/** Renderer-independent swept oriented footprints, metres and radians. */
export interface Footprint { halfWidth: number; halfLength: number }
export interface Transform2 { x:number; z:number; yaw:number }
export interface Obstacle extends Transform2, Footprint { id:string }
export type Boundary = { kind:'circle'; radius:number } | { kind:'polygon'; points:readonly {x:number;z:number}[] };
export const DEFAULT_BOUNDARY: Boundary = {kind:'circle',radius:32};
export const DEFAULT_FOOTPRINT: Footprint = {halfWidth:1.02,halfLength:2.45};
/** Convex, counter-clockwise x/z polygon; inward-facing unit half-planes. */
export function boundaryEdges(boundary: Boundary) {
  if(boundary.kind==='circle')return [];
  return boundary.points.map((a,i)=>{
    const b=boundary.points[(i+1)%boundary.points.length],dx=b.x-a.x,dz=b.z-a.z;
    const length=Math.hypot(dx,dz);
    return {a,b,nx:-dz/length,nz:dx/length,length};
  });
}
export function boundaryExtents(boundary: Boundary) {
  if(boundary.kind==='circle')return {halfWidth:boundary.radius,halfLength:boundary.radius};
  return {halfWidth:Math.max(...boundary.points.map(p=>Math.abs(p.x))),
    halfLength:Math.max(...boundary.points.map(p=>Math.abs(p.z)))};
}
export function corners(p: Transform2, box: Footprint) {
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return [-1,1].flatMap(x=>[-1,1].map(z=>({
    x:p.x+c*x*box.halfWidth+s*z*box.halfLength,
    z:p.z-s*x*box.halfWidth+c*z*box.halfLength,
  })));
}
export function wallClearance(p: Transform2, box: Footprint, boundary: Boundary | number=DEFAULT_BOUNDARY) {
  const shape=typeof boundary==='number'?{kind:'circle' as const,radius:boundary}:boundary;
  const points=corners(p,box);
  if(shape.kind==='circle')return shape.radius-Math.max(...points.map(v=>Math.hypot(v.x,v.z)));
  return Math.min(...boundaryEdges(shape).map(e=>Math.min(...points.map(v=>(v.x-e.a.x)*e.nx+(v.z-e.a.z)*e.nz))));
}
/** Conservative body-to-solid distance, also used for stunt clearance around internal walls. */
export function solidClearance(p:Transform2,box:Footprint,obstacles:readonly Obstacle[],boundary:Boundary=DEFAULT_BOUNDARY) {
  let clearance=wallClearance(p,box,boundary);
  const radius=Math.hypot(box.halfWidth,box.halfLength);
  for(const obstacle of obstacles)clearance=Math.min(clearance,pointClearance(obstacle,obstacle,p.x,p.z,radius));
  return clearance;
}
export function pointClearance(p: Transform2, box: Footprint, x:number,z:number,radius:number) {
  const dx=x-p.x,dz=z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-box.halfWidth),
    Math.max(0,Math.abs(dx*s+dz*c)-box.halfLength))-radius;
}
function overlap(a:Transform2,box:Footprint,b:Obstacle) {
  const ac=corners(a,box),bc=corners(b,b);
  let depth=Infinity,nx=0,nz=0;
  for(const yaw of [a.yaw,b.yaw])for(const axis of [[Math.cos(yaw),-Math.sin(yaw)],[Math.sin(yaw),Math.cos(yaw)]]) {
    const pa=ac.map(p=>p.x*axis[0]+p.z*axis[1]),pb=bc.map(p=>p.x*axis[0]+p.z*axis[1]);
    const amount=Math.min(Math.max(...pa)-Math.min(...pb),Math.max(...pb)-Math.min(...pa));
    if(amount<0)return null;
    if(amount<depth){
      depth=amount;
      const sign=(a.x-b.x)*axis[0]+(a.z-b.z)*axis[1]>=0?1:-1;
      nx=axis[0]*sign;nz=axis[1]*sign;
    }
  }
  return {depth,nx,nz};
}
export function sweepCollision(previous:Transform2,next:Transform2,box:Footprint,obstacles:Obstacle[],boundary: Boundary | number=DEFAULT_BOUNDARY) {
  const shape=typeof boundary==='number'?{kind:'circle' as const,radius:boundary}:boundary;
  const edges=boundaryEdges(shape);
  const yaw=Math.atan2(Math.sin(next.yaw-previous.yaw),Math.cos(next.yaw-previous.yaw));
  const steps=Math.max(1,Math.ceil((Math.hypot(next.x-previous.x,next.z-previous.z)
    +Math.abs(yaw)*Math.hypot(box.halfWidth,box.halfLength))/.08));
  for(let i=0;i<=steps;i++){
    const t=i/steps,p={x:previous.x+(next.x-previous.x)*t,z:previous.z+(next.z-previous.z)*t,yaw:previous.yaw+yaw*t};
    const points=corners(p,box);
    if(shape.kind==='circle'){
      const far=points.reduce((a,b)=>Math.hypot(a.x,a.z)>Math.hypot(b.x,b.z)?a:b);
      const length=Math.hypot(far.x,far.z);
      if(length>=shape.radius){
        const nx=-far.x/length,nz=-far.z/length,depth=length-shape.radius+.002;
        return {...p,x:p.x+nx*depth,z:p.z+nz*depth,nx,nz,kind:'wall' as const};
      }
    } else {
      let contact=false,nx=0,nz=0;
      // Resolve every violated half-plane so a clipped corner cannot leave the body outside.
      for(const edge of edges){
        const distance=Math.min(...corners(p,box).map(v=>(v.x-edge.a.x)*edge.nx+(v.z-edge.a.z)*edge.nz));
        if(distance<=0){
          p.x+=edge.nx*(-distance+.002);p.z+=edge.nz*(-distance+.002);
          nx+=edge.nx;nz+=edge.nz;contact=true;
        }
      }
      if(contact){const length=Math.hypot(nx,nz);return {...p,nx:nx/length,nz:nz/length,kind:'wall' as const};}
    }
    for(const obstacle of obstacles){
      // Most props are across the yard; reject them before the four-axis SAT.
      const reach=Math.hypot(box.halfWidth,box.halfLength)+Math.hypot(obstacle.halfWidth,obstacle.halfLength);
      if((p.x-obstacle.x)**2+(p.z-obstacle.z)**2>reach*reach)continue;
      const hit=overlap(p,box,obstacle);
      if(hit)return {...p,x:p.x+hit.nx*(hit.depth+.002),z:p.z+hit.nz*(hit.depth+.002),
        nx:hit.nx,nz:hit.nz,kind:'obstacle' as const};
    }
  }
  return null;
}
