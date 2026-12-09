import {makePdf} from './pdf.js';
const $=id=>document.getElementById(id), rows=[];
let busy=false, result;
function lock(on){busy=on;$('controls').disabled=on;}
function say(msg){$('status').textContent=msg;}
function reset(){if(result) URL.revokeObjectURL(result); result=null;$('download').hidden=true;say('');}
function loadImage(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('This image could not be opened.'));im.src=url;});}
function render(){
  $('list').replaceChildren(); $('create').disabled=!rows.length;
  $('count').textContent=rows.length?rows.length+' of 12 pages':'No images selected';
  rows.forEach((r,i)=>{
    const li=document.createElement('li'),img=document.createElement('img'),name=document.createElement('span');
    img.src=r.thumb;img.alt='';name.textContent=(i+1)+'. '+r.name;li.append(img,name);
    for(const [label,delta] of [['↑',-1],['↓',1],['×',0]]){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.setAttribute('aria-label',(delta===0?'Remove':delta<0?'Move up':'Move down')+' '+r.name);
      b.disabled=delta!==0&&(i+delta<0||i+delta>=rows.length);
      b.onclick=()=>{reset();if(delta===0){URL.revokeObjectURL(r.url);rows.splice(i,1);}else [rows[i],rows[i+delta]]=[rows[i+delta],rows[i]];render();};li.append(b);
    }
    $('list').append(li);
  });
}
async function add(files){
  if(busy||!files.length)return;lock(true);reset();const errors=[];
  try{for(const f of files){
    if(rows.length===12){errors.push('The document holds 12 pages.');break;}
    if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12*1024**2){errors.push(f.name+' needs to be JPG, PNG or WebP and under 12 MiB.');continue;}
    if(rows.reduce((s,r)=>s+r.size,0)+f.size>60*1024**2){errors.push('Total input limit is 60 MiB.');continue;}
    const url=URL.createObjectURL(f);
    try{const im=await loadImage(url);if(im.width*im.height>32000000)throw Error('Image exceeds 32 megapixels.');
      const cv=document.createElement('canvas');cv.width=80;cv.height=80;const ctx=cv.getContext('2d');const s=Math.min(80/im.width,80/im.height);ctx.drawImage(im,0,0,im.width*s,im.height*s);
      rows.push({url,name:f.name,size:f.size,thumb:cv.toDataURL()});
    }catch(e){URL.revokeObjectURL(url);errors.push(f.name+': '+e.message);}
  }}finally{render();lock(false);$('files').value='';say(errors.join(' '));}
}
$('files').onchange=e=>add([...e.target.files]);
$('pick').onclick=()=>$('files').click();
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');add([...e.dataTransfer.files]);};
for(const id of ['paper','quality','margin'])$(id).onchange=reset;
$('create').onclick=async()=>{
 if(busy||!rows.length)return;lock(true);reset();
 try{const pages=[];for(const [i,r] of rows.entries()){
   say('Preparing page '+(i+1)+' of '+rows.length+'…');const im=await loadImage(r.url);
   const compact=$('quality').value==='compact',s=Math.min(1,(compact?1500:2600)/Math.max(im.width,im.height));
   const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.width*s));cv.height=Math.max(1,Math.round(im.height*s));
   const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(im,0,0,cv.width,cv.height);
   const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',compact?.66:.89));if(!blob)throw Error();
   let [pw,ph]=$('paper').value==='letter'?[612,792]:[595.28,841.89];if(im.width>im.height)[pw,ph]=[ph,pw];
   pages.push({jpeg:new Uint8Array(await blob.arrayBuffer()),w:cv.width,h:cv.height,pw,ph,margin:Number($('margin').value)});cv.width=cv.height=1;
 }
 const pdf=makePdf(pages);result=URL.createObjectURL(pdf);$('download').href=result;$('download').hidden=false;say('PDF ready · '+pages.length+' page'+(pages.length===1?'':'s')+' · '+Math.ceil(pdf.size/1024)+' KiB');$('download').focus();
 }catch{say('Could not create the PDF. Try fewer pages or Compact quality.');}finally{lock(false);}
};
render();
