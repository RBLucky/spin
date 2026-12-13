import { BackSide, InstancedMesh, Matrix3, Matrix4, Mesh, Object3D, Vector3 } from 'three';

type Surface = { height:number; normal:Vector3 };
type Triangle = {
  x:number; y:number; z:number; bx:number; bz:number; cx:number; cz:number;
  by:number; cy:number; determinant:number; normal:Vector3;
};
const indexes=new WeakMap<Object3D,CarSurfaces>();
const CELL=.15;
/** One number per grid cell: contact fitting samples millions of times, so avoid building string keys. */
const cellKey=(x:number,z:number)=>(x+32768)*65536+(z+32768);

/** Exact upward-facing triangles in a socket-local X/Z grid. Build once per car;
 * a hand/sole sample then visits only the triangles immediately beneath it. */
export class CarSurfaces {
  private cells=new Map<number,Triangle[]>();

  constructor(socket:Object3D) {
    const body=socket.parent;
    if(!body)throw Error('Contact socket must belong to a car body');
    body.updateWorldMatrix(true,true);
    const inverse=socket.matrixWorld.clone().invert();
    body.traverse(object=>{
      if(!(object instanceof Mesh) || (object as Mesh & {isSkinnedMesh?:boolean}).isSkinnedMesh)return;
      const transform=inverse.clone().multiply(object.matrixWorld);
      if(object instanceof InstancedMesh) {
        const instance=new Matrix4();
        for(let i=0;i<object.count;i++) {
          object.getMatrixAt(i,instance);
          this.addMesh(object,transform.clone().multiply(instance));
        }
      } else this.addMesh(object,transform);
    });
  }

  private addMesh(mesh:Mesh,transform:Matrix4) {
    const geometry=mesh.geometry,position=geometry.getAttribute('position'),index=geometry.index;
    if(!position)return;
    const vertices=Array.from({length:position.count},(_,i)=>mesh.getVertexPosition(i,new Vector3()));
    const local=vertices.map(p=>p.clone().applyMatrix4(transform));
    const normalMatrix=new Matrix3().getNormalMatrix(transform);
    const groups=Array.isArray(mesh.material)?geometry.groups:[{start:0,count:index?.count??position.count,materialIndex:0}];
    const drawStart=geometry.drawRange.start,drawEnd=drawStart+geometry.drawRange.count;
    for(const group of groups) {
      const material=Array.isArray(mesh.material)?mesh.material[group.materialIndex??0]:mesh.material;
      if(!material || material.transparent || material.side===BackSide)continue;
      const end=Math.min(group.start+group.count,drawEnd,index?.count??position.count);
      for(let i=Math.max(group.start,drawStart);i+2<end;i+=3) {
        const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
        const normal=vertices[ib].clone().sub(vertices[ia]).cross(vertices[ic].clone().sub(vertices[ia]))
          .applyNormalMatrix(normalMatrix);
        if(normal.y<.65)continue;
        const a=local[ia],b=local[ib],c=local[ic];
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
        const determinant=bx*cz-bz*cx;
        if(Math.abs(determinant)<1e-14)continue;
        const triangle:Triangle={x:a.x,y:a.y,z:a.z,bx,bz,cx,cz,by:b.y-a.y,cy:c.y-a.y,determinant,normal};
        const minX=Math.floor(Math.min(a.x,b.x,c.x)/CELL),maxX=Math.floor(Math.max(a.x,b.x,c.x)/CELL);
        const minZ=Math.floor(Math.min(a.z,b.z,c.z)/CELL),maxZ=Math.floor(Math.max(a.z,b.z,c.z)/CELL);
        for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++) {
          const key=cellKey(x,z),cell=this.cells.get(key);
          if(cell)cell.push(triangle);else this.cells.set(key,[triangle]);
        }
      }
    }
  }

  highest(x:number,z:number,low:number,high:number):Surface|undefined {
    const cell=this.cells.get(cellKey(Math.floor(x/CELL),Math.floor(z/CELL)));
    let result:Surface|undefined;
    if(!cell)return;
    for(const t of cell) {
      const dx=x-t.x,dz=z-t.z;
      const u=(dx*t.cz-dz*t.cx)/t.determinant,v=(t.bx*dz-t.bz*dx)/t.determinant;
      if(u<0 || v<0 || u+v>1)continue;
      const height=t.y+u*t.by+v*t.cy;
      if(height<low || height>high || (result && height<=result.height))continue;
      result={height,normal:t.normal};
    }
    return result;
  }
}

export function carSurfaces(socket:Object3D) {
  let surfaces=indexes.get(socket);
  if(!surfaces){surfaces=new CarSurfaces(socket);indexes.set(socket,surfaces);}
  return surfaces;
}
