import { crest } from './bull-mark.ts';
import * as THREE from 'three';
import { boundaryExtents } from './collision.ts';
import { BILLS_BOUNDARY, BILLS_OBSTACLES } from './venue-layout.ts';

const ink='#101222',coral='#ff453d',gold='#ffbd57',paper='#fff3dc';
export const SHOWGROUND_TAGLINE='Smoke Wheels Not Drugs';
type Pen=CanvasRenderingContext2D;
function lettering(g:Pen,text:string,x:number,y:number,w:number,h:number,color:string){
  g.save();g.translate(x,y);g.transform(1,0,-.16,1,0,0);
  g.font='1000 100px "Arial Black", Arial, sans-serif';
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=color;
  g.scale(w/g.measureText(text).width,h/72);
  if(text==='MADBULL' && g.globalCompositeOperation==='source-over'){
    g.lineJoin='round';g.strokeStyle=paper;g.lineWidth=5;g.strokeText(text,0,36);
    g.fillStyle='#ef1539';
  }
  g.fillText(text,0,36);g.restore();
}

export function paintVenueSign(title:string,sub:string,background=ink,accent=gold){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const g=canvas.getContext('2d')!;
  if(title===SHOWGROUND_TAGLINE){
    // One continuous fascia across the stand, framed by the racing stripes.
    canvas.height=64;
    g.fillStyle=background;g.fillRect(0,0,1024,64);
    g.transform(1,0,-.16,1,5,0);
    for(const x of [8,954])for(let i=0;i<3;i++){
      g.fillStyle=i===1?accent:coral;
      g.fillRect(x+i*23,0,16,64);
    }
    g.resetTransform();
    lettering(g,title.toUpperCase(),512,32,836,46,paper);
    return canvasMap(canvas);
  }
  g.fillStyle=background;g.fillRect(0,0,1024,256);
  g.fillStyle=coral;
  for(let i=0;i<3;i++){g.save();g.translate(977+i*26,0);g.transform(1,0,-.26,1,0,0);g.fillRect(0,0,14,256);g.restore();}
  crest(g,127,128,218);
  lettering(g,title,575,99,663,109,paper);
  lettering(g,sub,576,202,637,29,accent);
  return canvasMap(canvas);
}
function canvasMap(canvas:HTMLCanvasElement){
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  return map;
}

/** Painted once beneath the rubber, in metres, so fresh skids cross the graphics. */
export function paintRing(g:Pen){
  const {halfWidth,halfLength}=boundaryExtents(BILLS_BOUNDARY);
  g.save();g.translate(g.canvas.width/2,g.canvas.height/2);
  g.scale(g.canvas.width/(2*halfWidth),g.canvas.height/(2*halfLength));
  g.globalCompositeOperation='destination-over';g.globalAlpha=.83;
  function arc(r:number,width:number,color:string,start=0,end=Math.PI*2){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(0,0,r,start,end);g.stroke();
  }
  if(BILLS_BOUNDARY.kind==='polygon'){
    g.beginPath();for(const p of BILLS_BOUNDARY.points)g.lineTo(p.x,p.z);g.closePath();
    g.strokeStyle=gold;g.lineWidth=4;g.stroke();
  }
  for(const o of BILLS_OBSTACLES){
    g.save();g.translate(o.x,o.z);g.rotate(-o.yaw);
    const a=o.halfWidth+1,b=o.halfLength+1;
    g.strokeStyle=paper;g.lineWidth=.13;g.strokeRect(-a,-b,2*a,2*b);
    g.beginPath();g.rect(-a,-b,a*2,b*2);g.clip();
    g.strokeStyle=coral;g.lineWidth=.54;
    for(let x=-a-b;x<a+b;x+=1.25){g.beginPath();g.moveTo(x-b,-b);g.lineTo(x+b,b);g.stroke();}
    g.restore();
  }
  arc(8.7,.12,paper);arc(9,.21,gold);arc(17,.18,paper);arc(21,.25,gold);
  crest(g,0,-1.1,11.5);
  lettering(g,'MADBULL',0,4.45,10,1.66,paper);
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36;
    arc(17.55,i%3?.38:.86,i%3?paper:coral,a,a+.028);
    if(i%18===0){
      g.save();g.rotate(a);
      lettering(g,i%36?'MADBULL':'BILL$ N SMOKE',0,-19.32,11,1.18,paper);
      for(const dx of [-1,1])arc(19.4,1.85,dx<0?coral:gold,-Math.PI/2+dx*.52-.17,-Math.PI/2+dx*.52+.17);
      g.restore();
    }
  }
  for(const side of [-1,1]){
    g.save();g.translate(side*51,0);g.rotate(side*Math.PI/2);
    arc(10,.18,paper);arc(9.45,.43,coral);
    crest(g,0,-2.3,8.6);lettering(g,'BILL$ N SMOKE',0,3,14,2,paper);
    lettering(g,'JOHANNESBURG',0,5.35,9,.87,gold);g.restore();
  }
  g.restore();
}

/** A single shared scoreboard feed. Redraw only when the displayed figures change. */
export class LiveBoard {
  readonly map:THREE.CanvasTexture;
  private g:Pen;
  private last='';
  private next=0;
  constructor(){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=384;
    this.g=canvas.getContext('2d')!;this.map=canvasMap(canvas);
    this.map.generateMipmaps=false;this.map.minFilter=THREE.LinearFilter;
    this.update(0,0,1);
  }
  update(time:number,score:number,combo:number){
    if(time>0 && time<this.next && time>=this.next-.25)return;
    this.next=time+.25;
    const value=Math.floor(score).toLocaleString('en-US');
    const key=value+'/'+combo;
    if(key===this.last)return;
    this.last=key;
    const g=this.g;
    const grad=g.createLinearGradient(0,0,1024,380);
    grad.addColorStop(0,'#501226');grad.addColorStop(.5,ink);grad.addColorStop(1,'#211736');
    g.fillStyle=grad;g.fillRect(0,0,1024,384);
    crest(g,158,186,289);
    lettering(g,'BILL$ N SMOKE',636,70,634,76,paper);
    if(score>0){
      lettering(g,value.padStart(5,'0'),552,216,448,118,gold);
      lettering(g,'×'+combo,880,216,146,96,coral);
    }else lettering(g,'MADBULL',636,210,606,113,gold);
    lettering(g,score>0?'CROWD SCORE     /     LIVE':SHOWGROUND_TAGLINE.toUpperCase(),630,330,603,39,paper);
    g.fillStyle='#0003';for(let i=0;i<384;i+=5)g.fillRect(0,i,1024,1);
    this.map.needsUpdate=true;
  }
}
