import { InstancedMesh, Matrix4, Mesh, Object3D, Vector3 } from 'three';

type Triangle={a:Vector3;by:number;bz:number;cy:number;cz:number;bx:number;cx:number;det:number};
const cache=new WeakMap<Object3D,Map<number,CarSideSurfaces>>();
const CELL=.08;

/** Double-sided outer door shell in socket coordinates, including glazing.
 * Used only for outboard contacts; an open window is not a solid volume. */
class CarSideSurfaces {
  private cells=new Map<string,Triangle[]>();
  constructor(socket:Object3D,side:number) {
    socket.parent!.updateWorldMatrix(true,true);
    const inverse=socket.matrixWorld.clone().invert();
    const add=(mesh:Mesh,matrix:Matrix4)=>{
      const g=mesh.geometry,p=g.getAttribute('position'),index=g.index;
      if(!p)return;
      const vertices=Array.from({length:p.count},(_,i)=>{
        const v=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(matrix);
        v.x*=side;return v;
      });
      const groups=Array.isArray(mesh.material)?g.groups:[{start:0,count:index?.count??p.count,materialIndex:0}];
      for(const group of groups) {
        const material=Array.isArray(mesh.material)?mesh.material[group.materialIndex??0]:mesh.material;
        if(!material)continue;
        const end=Math.min(group.start+group.count,g.drawRange.start+g.drawRange.count,index?.count??p.count);
        for(let i=Math.max(group.start,g.drawRange.start);i+2<end;i+=3) {
          const [a,b,c]=[0,1,2].map(k=>vertices[index?index.getX(i+k):i+k]);
          if(Math.max(a.x,b.x,c.x)<.6 || Math.min(a.x,b.x,c.x)>1.4)continue;
          const by=b.y-a.y,bz=b.z-a.z,cy=c.y-a.y,cz=c.z-a.z,det=by*cz-bz*cy;
          if(Math.abs(det)<1e-14)continue;
          const triangle={a,by,bz,cy,cz,bx:b.x-a.x,cx:c.x-a.x,det};
          for(let y=Math.floor(Math.min(a.y,b.y,c.y)/CELL);y<=Math.floor(Math.max(a.y,b.y,c.y)/CELL);y++)
            for(let z=Math.floor(Math.min(a.z,b.z,c.z)/CELL);z<=Math.floor(Math.max(a.z,b.z,c.z)/CELL);z++) {
              const key=`${y},${z}`,cell=this.cells.get(key);
              if(cell)cell.push(triangle);else this.cells.set(key,[triangle]);
            }
        }
      }
    };
    socket.parent!.traverse(object=>{
      if(!(object instanceof Mesh) || (object as Mesh & {isSkinnedMesh?:boolean}).isSkinnedMesh)return;
      const matrix=inverse.clone().multiply(object.matrixWorld);
      if(object instanceof InstancedMesh) {
        const instance=new Matrix4();
        for(let i=0;i<object.count;i++){object.getMatrixAt(i,instance);add(object,matrix.clone().multiply(instance));}
      } else add(object,matrix);
    });
  }

  outermost(y:number,z:number):number|undefined {
    let result:number|undefined;
    for(const t of this.cells.get(`${Math.floor(y/CELL)},${Math.floor(z/CELL)}`)??[]) {
      const dy=y-t.a.y,dz=z-t.a.z,u=(dy*t.cz-dz*t.cy)/t.det,v=(t.by*dz-t.bz*dy)/t.det;
      if(u<0 || v<0 || u+v>1)continue;
      const x=t.a.x+u*t.bx+v*t.cx;
      if(x>.6 && x<1.4 && (result===undefined || x>result))result=x;
    }
    return result;
  }
}

export function carSideSurfaces(socket:Object3D,side:number) {
  let sides=cache.get(socket);
  if(!sides){sides=new Map();cache.set(socket,sides);}
  let surface=sides.get(side);
  if(!surface){surface=new CarSideSurfaces(socket,side);sides.set(side,surface);}
  return surface;
}
