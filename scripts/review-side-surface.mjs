import {Mesh,SkinnedMesh,Vector3} from 'three';

/** Offline, double-sided side-ray index. Reports the outermost shell at Y/Z,
 * not solid containment: skin inside an open window needs separate review. */
export function reviewSideSurface(socket,side=-1) {
  socket.parent.updateWorldMatrix(true,true);
  const inverse=socket.matrixWorld.clone().invert(),cells=new Map(),size=.08;
  socket.parent.traverse(mesh=>{
    if(!(mesh instanceof Mesh) || mesh instanceof SkinnedMesh)return;
    const g=mesh.geometry,p=g.attributes.position,index=g.index;
    const matrix=inverse.clone().multiply(mesh.matrixWorld);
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
        const triangle={a,by,bz,cy,cz,bx:b.x-a.x,cx:c.x-a.x,det,name:mesh.name};
        for(let y=Math.floor(Math.min(a.y,b.y,c.y)/size);y<=Math.floor(Math.max(a.y,b.y,c.y)/size);y++)
          for(let z=Math.floor(Math.min(a.z,b.z,c.z)/size);z<=Math.floor(Math.max(a.z,b.z,c.z)/size);z++) {
            const key=`${y},${z}`,cell=cells.get(key);
            if(cell)cell.push(triangle);else cells.set(key,[triangle]);
          }
      }
    }
  });
  return (y,z)=>{
    let best;
    for(const t of cells.get(`${Math.floor(y/size)},${Math.floor(z/size)}`)??[]) {
      const dy=y-t.a.y,dz=z-t.a.z,u=(dy*t.cz-dz*t.cy)/t.det,v=(t.by*dz-t.bz*dy)/t.det;
      if(u<0 || v<0 || u+v>1)continue;
      const x=t.a.x+u*t.bx+v*t.cx;
      if(x>.6 && x<1.4 && (!best || x>best.x))best={x,name:t.name};
    }
    return best;
  };
}
