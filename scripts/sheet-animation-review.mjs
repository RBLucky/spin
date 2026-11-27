/** Label the offline inspection renders and group them into readable contact sheets. */
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
const prefix=process.argv.includes('--detail')?'detail-':'';
for(const car of ['e30','e36','bmw-2002','e34','e30-pandem']) {
  const folder=`assets-source/characters/animation-review/${car}`;
  const frames=JSON.parse(await readFile(`${folder}/${prefix}renders.json`,'utf8'));
  for(let start=0;start<frames.length;start+=12) {
    const slice=frames.slice(start,start+12),layers=[];
    for(const [i,frame] of slice.entries()) {
      const x=(i%4)*400,y=Math.floor(i/4)*326;
      layers.push({input:await sharp(`${folder}/${frame.file}`).resize(400,300).toBuffer(),left:x,top:y+26});
      layers.push({input:Buffer.from(`<svg width="400" height="26"><rect width="400" height="26" fill="#16191e"/><text x="8" y="18" font-size="13" font-family="sans-serif" fill="white">${frame.label}</text></svg>`),left:x,top:y});
    }
    const file=`${folder}/${prefix}sheet-${String(start/12).padStart(2,'0')}.jpg`;
    await sharp({create:{width:1600,height:Math.ceil(slice.length/4)*326,channels:3,background:'#16191e'}})
      .composite(layers).jpeg({quality:90}).toFile(file);
    console.log(file);
  }
}
