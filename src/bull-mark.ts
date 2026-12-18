// The MadBull calf challenges the viewer head-on. His nose ring is a dummy.
// The same vector artwork feeds the dossier and every in-world print size.
const navy='#130f26', red='#ef1539', shade='#950e32', sun='#ffcb24', ivory='#fff8dc';
type Layer = [fill:string, path:string];
const disc:Layer[]=[
  [sun,'M196 105a76 76 0 1 1-152 0a76 76 0 1 1 152 0'],
];
const side:Layer[]=[
  // Swept horn with a flat gold underside
  [navy,'M89 52Q31 64 7 4Q-4 71 57 87L85 77Z'],
  [ivory,'M75 60Q29 60 11 26Q16 70 64 77Z'],
  ['#f29c31','M22 52Q45 70 73 65L66 77Q39 75 22 52'],
  // Ear
  [navy,'M64 80Q42 69 10 90Q37 119 69 108Z'],
  [red,'M63 87Q46 77 23 91Q38 103 55 102L37 91Q47 89 63 96Z'],
];
const face:Layer[]=[
  [navy,'M52 89L63 55L93 42L83 31L112 35L128 17L132 34L156 29L149 42L177 55L188 89L174 124L181 123L151 162L120 179L89 162L59 123L66 124Z'],
  [red,'M62 87L71 61L106 48L99 39L116 43L124 33L126 43L142 39L136 48L169 61L178 87L160 124H168L145 150H95L72 124H80Z'],
  ['#ff5630','M72 78L77 65L115 52L98 65L134 56L120 73L113 65L100 73L91 69Z'],
];
const features:Layer[]=[
  [shade,'M62 86L104 101L111 118L88 134L77 126L84 124Z'],
  // Brow, narrowed eye and cheek
  [navy,'M67 77Q89 83 117 101L109 112Q77 114 72 91L92 97Z'],
  [ivory,'M79 91L106 104Q85 109 79 91Z'],
  [navy,'M86 93L96 97L94 104L87 101Z'],
  [red,'M80 109L96 115L87 121Z'],
];
const muzzle:Layer[]=[
  [navy,'M120 108Q165 108 159 145Q155 169 120 169Q85 169 81 145Q75 108 120 108'],
  ['#ff7250','M120 115Q155 115 152 142Q148 158 120 158Q92 158 88 142Q85 115 120 115'],
  [navy,'M97 131Q101 122 111 137L108 143Q94 141 97 131 M143 131Q139 122 129 137L132 143Q146 141 143 131'],
  // Gold pacifier with a ring handle
  [navy,'M90 157Q98 140 120 144Q142 140 150 157Q151 169 138 174A18 18 0 1 1 102 174Q89 169 90 157'],
  [sun,'M97 158Q101 147 120 151Q139 147 143 158Q143 168 131 168H109Q97 168 97 158'],
  [navy,'M133 173A13 13 0 1 1 107 173A13 13 0 1 1 133 173'],
  [sun,'M132 174A12 12 0 1 1 108 174A12 12 0 1 1 132 174 M126 174A6 6 0 1 0 114 174A6 6 0 1 0 126 174'],
  [ivory,'M126 158A6 5 0 1 1 114 158A6 5 0 1 1 126 158'],
];
const layers:[Layer[],boolean][]=[[disc,false],[side,false],[side,true],[face,false],[features,false],[features,true],[muzzle,false]];
export const bullMark=`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 240 196">${layers.map(([parts,flip])=>
  `<g${flip?' transform="translate(240 0) scale(-1 1)"':''}>${parts.map(([fill,d])=>`<path fill="${fill}" d="${d}"/>`).join('')}</g>`
).join('')}</svg>`;

let stamp:HTMLCanvasElement|undefined;
export function crest(g:CanvasRenderingContext2D,x:number,y:number,width:number){
  // Build one opaque-layer composite. Ground paint uses destination-over to
  // preserve rubber marks, which would otherwise hide the face behind the sun.
  if(!stamp){
    stamp=document.createElement('canvas');stamp.width=960;stamp.height=784;
    const pen=stamp.getContext('2d')!;pen.scale(4,4);
    for(const [parts,flip] of layers){
      pen.save();
      if(flip){pen.translate(240,0);pen.scale(-1,1);}
      for(const [fill,d] of parts){pen.fillStyle=fill;pen.fill(new Path2D(d));}
      pen.restore();
    }
  }
  const height=width*196/240;
  g.drawImage(stamp,x-width/2,y-height/2,width,height);
}
