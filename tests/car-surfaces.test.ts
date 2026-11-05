import test from 'node:test';
import assert from 'node:assert/strict';
import {BackSide,BoxGeometry,DoubleSide,Group,InstancedMesh,Matrix3,Matrix4,Mesh,
  MeshBasicMaterial,PlaneGeometry,Raycaster,Vector3} from 'three';
import {CarSurfaces,carSurfaces} from '../src/car-surfaces.ts';

function fixture() {
  const world=new Group(),body=new Group(),socket=new Group();
  world.add(body);body.add(socket);
  socket.position.set(.06,-.04,.1);socket.scale.setScalar(.8);
  const opaque=new MeshBasicMaterial(),transparent=new MeshBasicMaterial({transparent:true});
  const roof=new Mesh(new BoxGeometry(1.6,.1,2.4),[opaque,opaque,opaque,opaque,opaque,opaque]);
  roof.position.y=1.3;roof.rotation.z=.07;body.add(roof);
  const glass=new Mesh(new PlaneGeometry(1,1),transparent);
  glass.rotation.x=-Math.PI/2;glass.position.y=1.6;body.add(glass);
  const back=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({side:BackSide}));
  back.rotation.x=-Math.PI/2;back.position.y=1.8;body.add(back);
  const underside=new Mesh(new PlaneGeometry(.5,.5),new MeshBasicMaterial({side:DoubleSide}));
  underside.rotation.x=Math.PI/2;underside.position.y=1.9;body.add(underside);
  const trimmedGeometry=new PlaneGeometry(.6,.6);
  trimmedGeometry.setDrawRange(0,3);
  const trimmed=new Mesh(trimmedGeometry,opaque);
  trimmed.rotation.x=-Math.PI/2;trimmed.position.set(-1.1,1.1,0);body.add(trimmed);
  const instances=new InstancedMesh(new BoxGeometry(.3,.1,.3),opaque,2);
  instances.setMatrixAt(0,new Matrix4().makeTranslation(.95,1.1,.6));
  instances.setMatrixAt(1,new Matrix4().makeTranslation(.95,1.15,-.6));
  body.add(instances);
  return {world,body,socket};
}

test('socket surface index agrees with independent raycasts across groups, instances and material sides',()=>{
  const {world,body,socket}=fixture();
  world.position.set(9,3,-7);world.rotation.set(.12,.7,-.08);world.scale.setScalar(1.4);
  body.updateWorldMatrix(true,true);
  const index=new CarSurfaces(socket),meshes:Mesh[]=[];
  body.traverse(o=>{if(o instanceof Mesh)meshes.push(o);});
  const up=new Vector3(0,1,0).transformDirection(socket.matrixWorld),down=up.clone().negate();
  const normalMatrix=new Matrix3();
  let covered=0,empty=0;
  for(let ix=-10;ix<=10;ix++)for(let iz=-10;iz<=10;iz++){
    const x=ix*.15+.013,z=iz*.15+.027;
    const hits=new Raycaster(socket.localToWorld(new Vector3(x,3,z)),down)
      .intersectObjects(meshes,false);
    const expected=hits.find(hit=>{
      if(!hit.face)return false;
      const mesh=hit.object as Mesh,mat=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
      const normal=hit.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(mesh.matrixWorld));
      const y=socket.worldToLocal(hit.point.clone()).y;
      return !mat.transparent && normal.dot(up)>=.65 && y>=.5 && y<=2.5;
    });
    const actual=index.highest(x,z,.5,2.5);
    assert.equal(!!actual,!!expected,`surface coverage at ${x},${z}`);
    if(expected&&actual) {
      covered++;
      assert.ok(Math.abs(actual.height-socket.worldToLocal(expected.point.clone()).y)<1e-8);
    } else empty++;
  }
  assert.ok(covered>100 && empty>100,'both supported and unsupported samples');
});

test('cached socket surfaces remain valid after whole-car movement and body roll',()=>{
  const {world,body,socket}=fixture();
  const index=carSurfaces(socket);
  const before=index.highest(.3,.1,.5,2.5)!;
  assert.ok(before);
  world.position.set(18,2,-5);world.rotation.y=1.8;body.rotation.z=.04;
  world.updateMatrixWorld(true);
  assert.equal(carSurfaces(socket),index);
  const rebuilt=new CarSurfaces(socket).highest(.3,.1,.5,2.5)!;
  assert.ok(Math.abs(before.height-rebuilt.height)<1e-8);
  assert.ok(before.normal.distanceTo(rebuilt.normal)<1e-8);
});
