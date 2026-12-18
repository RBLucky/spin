import { boundaryEdges, type Boundary, type Obstacle } from './collision.ts';

/** Four times the former 32m-radius asphalt area, not four times each dimension. */
export const ORIGINAL_VENUE_AREA = Math.PI * 32 ** 2;
const outline = [[-76,-46],[61,-46],[76,-31],[76,34],[64,46],[-64,46],[-76,34]];
const area = Math.abs(outline.reduce((sum,p,i)=>{
  const q=outline[(i+1)%outline.length];return sum+p[0]*q[1]-q[0]*p[1];
},0))/2;
const scale = Math.sqrt(ORIGINAL_VENUE_AREA*4/area);
/** Reference-led straight runs and clipped corners; original fictional layout. */
export const BILLS_BOUNDARY: Boundary = {
  kind:'polygon',points:outline.map(([x,z])=>({x:x*scale,z:z*scale})),
};
export const BILLS_AREA = ORIGINAL_VENUE_AREA*4;

export interface TyreWall extends Obstacle { height:number }
function wall(id:string,ax:number,az:number,bx:number,bz:number,halfWidth=.62):TyreWall {
  return {id,x:(ax+bx)/2,z:(az+bz)/2,yaw:Math.atan2(bx-ax,bz-az),
    halfWidth,halfLength:Math.hypot(bx-ax,bz-az)/2,height:1.05};
}
/** Broken internal runs give wide connecting passages and several different spinning spaces. */
export const BILLS_TYRE_WALLS: readonly TyreWall[] = [
  wall('tyre-divider-west',-34,-24,-34,12),
  wall('tyre-divider-west-return',-34,12,-48,12),
  wall('tyre-divider-east',34,-12,34,25),
  wall('tyre-divider-east-return',34,-12,49,-12),
  wall('tyre-chicane-north',-12,-31,10,-31),
  wall('tyre-chicane-south',-8,31,15,31),
];
export const BILLS_ISLANDS: readonly Obstacle[] = [
  {id:'madbull-island-west',x:-55,z:-16,yaw:0,halfWidth:2.2,halfLength:3.4},
  {id:'madbull-island-east',x:55,z:18,yaw:.18,halfWidth:2.2,halfLength:3.4},
];
// Each booth shares its track-facing side with a divider. The rear and
// returns use the same tyre diameter as the physical wall.
export const MARSHAL_POSTS: Obstacle[] = [-1,1].flatMap(side=>[-1,1].map(end=>({
  id:`post-${side}-${end}`, x:side*35.86, z:side*(end===1?15:-5),
  yaw:0,halfWidth:1.24,halfLength:3.1,
})));
export const POST_WALLS = MARSHAL_POSTS.flatMap(({id,x,z})=>{
  const offset=.62*Math.sign(x);
  return [wall(id+'-rear',x+offset,z-3.1,x+offset,z+3.1),
    ...[-2.48,2.48].map(d=>wall(id+d,x-2*offset,z+d,x,z+d))];
});
export const BILLS_OBSTACLES: readonly Obstacle[] = [...BILLS_TYRE_WALLS,...BILLS_ISLANDS,...MARSHAL_POSTS];

/** Tyres sit outside the playable half-planes, so contact and visible inner faces coincide. */
export const BILLS_PERIMETER = boundaryEdges(BILLS_BOUNDARY).map((edge,i)=>
  wall(`boundary-tyres-${i}`,edge.a.x-edge.nx*.62,edge.a.z-edge.nz*.62,
    edge.b.x-edge.nx*.62,edge.b.z-edge.nz*.62));

export function billsSpectator(id:number,count:number) {
  const side=id%2===0?1:-1;
  if(id<144){
    const slot=Math.floor(id/2);
    return {x:-61+slot*122/71,z:side*48.6,yaw:side>0?Math.PI:0,y:0};
  }
  const seat=Math.floor((id-144)/4),row=seat%6;
  const columns=Math.ceil((count-144)/24);
  const x=(id%4<2?-43:43)+(Math.floor(seat/6)+.5)*32/columns-16+(row%2?.44:-.44);
  return {x,z:side*(54+row*1.4),y:.47+row*.45,yaw:side>0?Math.PI:0};
}
