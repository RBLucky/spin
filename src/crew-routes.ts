import { CatmullRomCurve3, Vector3 } from 'three';

/** Socket-space show routes shared by the simulation and the renderer. */
const lap=new CatmullRomCurve3([[2.6,0,.2],[2.6,0,3.6],[0,0,4.5],[-2.6,0,3.6],
  [-2.6,0,-3.6],[0,0,-4.5],[2.6,0,-3.6]].map(p=>new Vector3(p[0],p[1],p[2])),true,'centripetal');
/** Arc-length sampling keeps the runner moving through rounded corners. */
export function piratesRoute(elapsed:number) {
  const u=Math.max(0,Math.min(1,(elapsed-3)/5.5));
  const point=lap.getPointAt(u),tangent=lap.getTangentAt(u);
  return {point,yaw:Math.atan2(tangent.x,tangent.z)};
}
