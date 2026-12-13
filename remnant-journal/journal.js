'use strict';
const book=document.querySelector('#book'), spread=document.querySelector('#spread');
const status=document.querySelector('#status'), prev=book.querySelector('.prev'), next=book.querySelector('.next');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const art={
 cover:['bound-cover.webp',887,1774,'Closed black leather journal with three blue claw marks.'],
 title:['cover.jpg',599,1312,'The original illustrated Remnant title page.'],
 reveal:['nightmare-08.webp',308,326,'The Remnant bares its teeth beneath a blue moon.','nightmare-08-folio-overlay.png'],
 anatomy:['anatomy-leaf.webp',307,337,'Strange’s original anatomical sketches of the Remnant.','anatomy-leaf-folio-overlay.png'],
 wound:['nightmare-09.webp',307,326,'The Remnant lies injured on the forest floor.','nightmare-09-folio-overlay.png'],
 scrap:['loose-scrap.jpg',768,1024,'A weathered scrap bearing three blue claw marks.']
};
const plateAfter=new Map([[3,'reveal'],[4,'anatomy'],[6,'wound'],[8,'scrap']]);
// Original archive plates, placed alongside the entries that give them context.
const insets=new Map([
 [0,['03',308,341,'Between the trees','A large shadow stands between dark tree trunks.']],
 [2,['07',308,342,'First attempts','The original rough studies of the creature’s head, eye and paws.']],
 [8,['04',307,341,'The marks','Three blue cuts in the original dream illustration.']],
 [10,['10',307,342,'Still unfinished','The Remnant’s silhouette dissolves into blue strands.']],
 [11,['12',307,341,'The final study','The original drawing of the Remnant’s head and paws.']],
 [13,['14',307,341,'Awake','The Remnant looms above a lone figure among the trees.']],
 [14,['13',308,341,'The print','A hand with a blue-banded ring rests beside a large paw print.']],
 [16,['02',307,341,'Back among the trees','A lone figure stands in the original blue woodland illustration.']]
]);

let leaves=[{kind:'cover'}], at=0, shown=spread.firstElementChild, animation=null, start=null, suppress=0, frame=0;
let dimensions='';
const now=()=>performance.now();
const zoomed=()=>(window.visualViewport?.scale||1)>1.03;
function node(tag, cls, value){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(value!==undefined)n.textContent=value;
 return n;
}
function dressPaper(leaf,entry,part,record){
 // Stable variation for each journal leaf, including continuation leaves.
 const seed=(entry+1)*37+(part+1)*211;
 const stock=record?1:(entry+part)%3;
 leaf.dataset.stock=String(stock);
 leaf.dataset.paperKey=entry+'-'+part;
 if(stock&&seed%2===0)leaf.classList.add('reverse-stock');
 leaf.style.setProperty('--paper-warmth',(0.88+(seed%19)/100).toFixed(2));
 leaf.style.setProperty('--paper-light',(0.97+(seed%9)/100).toFixed(2));
 leaf.style.setProperty('--wear-x',(seed%2?6+(seed%27)/10:94-(seed%27)/10)+'%');
 leaf.style.setProperty('--wear-y',(20+(seed%63))+'%');
 leaf.style.setProperty('--wear-size',(13+(seed%34))+'px');
 leaf.style.setProperty('--wear-two-y',(12+(seed*7%76))+'%');
 leaf.style.setProperty('--wear-hue',seed%3===0?'#57352840':'#64331638');
}
function writing(title,continuation,record=false,entry=0,part=0,measuring=false){
 const leaf=node('article','leaf writing'+(record?' record':''));
 dressPaper(leaf,entry,part,record);
 const header=node('header',continuation?'continued':'');
 header.append(node('div','manuscript-kicker',record?'The Strange Archive · Card 001':continuation?'Strange’s journal · continued':'Strange’s journal'),node('h1','',title));
 const prose=node('div','prose');
 for(const side of ['right','left']){
  const edge=node('span','paper-fold fold-'+side);
  edge.setAttribute('aria-hidden','true');
  prose.append(edge);
 }
 leaf.append(header,prose);
 const inset=!record&&part===0?insets.get(entry):null;
 if(inset){
  leaf.classList.add('with-inset');
  leaf.append(mountedPlate(inset,entry,measuring));
 }
 return {leaf,prose};
}
function paragraph(text,emphasis){
 const p=node('p','',emphasis?undefined:text);
 if(emphasis)p.append(node('em','',text));
 return p;
}
function parse(raw){
 const emphasis=raw.startsWith('*')&&raw.endsWith('*');
 const text=(emphasis?raw.slice(1,-1):raw).replace(/\s+/g,' ').trim();
 return {emphasis,words:text.split(' ')};
}
function printParagraphs(source){
 // Pair brief observational beats on paper; keep dialogue, marginalia,
 // opening paragraphs, and the final beat of every entry on their own lines.
 const out=[];
 for(let i=0;i<source.length;i++){
  const current=source[i], following=source[i+1];
  const flowable=line=>line&&!/^[*“"'‘]/.test(line)&&!/[?!]$/.test(line);
  if(i>0&&i+1<source.length-1&&flowable(current)&&flowable(following)&&current.split(/\s+/).length<=19&&following.split(/\s+/).length<=22){
   out.push(current+' '+following);i++;
  }else out.push(current);
 }
 return out;
}
function isFull(p){
 const last=p.lastElementChild;
 if(last?.tagName!=='P')return false;
 return p.scrollHeight>p.clientHeight+1||last.getBoundingClientRect().bottom>p.getBoundingClientRect().bottom-4;
}
function calculate(){
 const old=leaves[at], nextLeaves=[{kind:'cover'},{kind:'intro',title:'A note from Strange'},{kind:'dedication',title:'For my wife'},{kind:'title'}];
 MANUSCRIPT.entries.forEach(({title,paragraphs},entry)=>{
  const pieces=printParagraphs(paragraphs).map(parse);
  let pIndex=0, offset=0, part=0;
  while(pIndex<pieces.length){
   const retreat={pIndex,offset};
   const {leaf,prose}=writing(title,part>0,false,entry,part,true);
   leaf.classList.add('probe');leaf.setAttribute('aria-hidden','true');
   spread.append(leaf);
   const contents=[];
   while(pIndex<pieces.length){
    const {emphasis,words}=pieces[pIndex];
    const remaining=words.slice(offset);
    const candidate=paragraph(remaining.join(' '),emphasis);
    prose.append(candidate);
    if(!isFull(prose)||prose.clientHeight<25){
     contents.push({text:remaining.join(' '),emphasis});pIndex++;offset=0;continue;
    }
    candidate.remove();
    if(contents.length)break;
    // An unusually long paragraph may be split, but never make type smaller to fit.
    let lo=1,hi=remaining.length,best=0;
    prose.append(candidate);
    const target=emphasis?candidate.firstElementChild:candidate;
    while(lo<=hi){
     const mid=(lo+hi)>>1;
     target.textContent=remaining.slice(0,mid).join(' ');
     if(isFull(prose))hi=mid-1;else{best=mid;lo=mid+1;}
    }
    best=Math.max(1,best);
    contents.push({text:remaining.slice(0,best).join(' '),emphasis});
    offset+=best;
    if(offset>=words.length){pIndex++;offset=0;}
    break;
   }
   leaf.remove();
   nextLeaves.push({kind:'entry',entry,part,title,contents,...retreat});part++;
  }
  const plate=plateAfter.get(entry);
  if(plate)nextLeaves.push({kind:plate});
 });
 nextLeaves.push({kind:'record'});
 leaves=nextLeaves;
 let target;
 if(old.kind==='entry'){
  target=leaves.findLastIndex(x=>x.kind==='entry'&&x.entry===old.entry&&(x.pIndex<old.pIndex||(x.pIndex===old.pIndex&&x.offset<=old.offset)));
 }else target=leaves.findIndex(x=>x.kind===old.kind);
 if(at===0&&shown.id==='cover'){controls();return;}
 turn(Math.max(0,target),false);
}
function asset(src,alt,overlay=false){
 const im=node('img',overlay?'folio-overlay':'');
 im.src='art/'+src;im.alt=alt;im.draggable=false;
 if(overlay)im.setAttribute('aria-hidden','true');
 return im;
}
function mountedPlate([file,w,h,caption,description],entry,measuring){
 const f=node('figure','mounted-plate '+(entry%2?'mount-right':'mount-left'));
 const panel=node('div','mounted-image');
 panel.style.setProperty('--inset-ratio',w/h);
 if(!measuring){
  const image=asset('inset-'+file+'.webp',description);
  image.width=w;image.height=h;image.decoding='async';
  panel.append(image);
 }
 const tape=node('span','plate-corner');
 tape.setAttribute('aria-hidden','true');
 panel.append(tape);
 f.append(panel,node('figcaption','',caption));
 return f;
}
function build(item){
 if(item.kind==='dedication'){
  const {leaf,prose}=writing(item.title,false,false,19,1);
  leaf.classList.add('closing-letter','dedication-leaf');
  leaf.querySelector('.manuscript-kicker').textContent='From the author';
  prose.append(
   node('p','dedication-words','Thank you for inspiring me to stay strange.'),
   node('h2','dreamers-heading','To the dreamers'),
   paragraph('I want your nightmares to inspire what I make next. Tell me what was there, or what you were afraid to turn around and see. If all you remember is one detail, start there.'),
   node('p','letter-signature','Strange')
  );
  const write=node('a','letter-link','Write to Strange');
  write.href='../archive.html#letter';
  write.setAttribute('aria-haspopup','dialog');
  prose.append(write,node('p','letter-note','No name or email required.'));
  return leaf;
 }
 if(item.kind==='intro'){
  const {leaf,prose}=writing(item.title,false,false,19,0);
  leaf.classList.add('front-note');
  leaf.querySelector('.manuscript-kicker').textContent='The Strange Archive';
  prose.append(
   paragraph('They call me Strange. I’m an artist. The things I see in my nightmares keep coming back until I draw them, paint them, or give them shape.'),
   paragraph('They decide when the work is done. Once they wake, their lives are tied to the original piece.'),
   paragraph('This is my record of the Remnant.')
  );
  const archive=node('a','archive-entry-link','Explore the Archive');
  archive.href='../archive.html';
  prose.append(archive);
  const mount=node('figure','wall-hanger-mount');
  mount.append(node('div','photo-window'),node('figcaption','','Wall hanger'));
  mount.hidden=!mount.querySelector('img[src]');
  mount.firstElementChild.setAttribute('aria-label','Reserved for a photo of the wall hanger');
  mount.firstElementChild.setAttribute('role','img');
  leaf.append(mount);
  return leaf;
 }
 if(item.kind==='entry'){
  const {leaf,prose}=writing(item.title,item.part>0,false,item.entry,item.part);
  item.contents.forEach(p=>prose.append(paragraph(p.text,p.emphasis)));
  return leaf;
 }
 if(item.kind==='record'){
  const {leaf,prose}=writing('Keeper’s record',false,true,18,0);
  const dl=node('dl','');
  MANUSCRIPT.record.forEach(([label,value])=>dl.append(node('dt','',label),node('dd','',value)));
  prose.append(dl);
  return leaf;
 }
 const [file,w,h,alt,overlay]=art[item.kind];
 const leaf=node('article','leaf art'), mat=node('div','image-mat'), plate=node('div','plate');
 plate.style.setProperty('--ratio',w/h);
 plate.append(asset(file,alt));
 if(overlay){
  const mask=node('span','folio-overlay');
  mask.setAttribute('aria-hidden','true');mask.style.backgroundImage='url("art/'+overlay+'")';
  plate.append(mask);
 }
 mat.append(plate);leaf.append(mat);return leaf;
}
function controls(){
 const item=leaves[at];
 book.dataset.kind=item.kind;
 book.dataset.leaf=String(at+1);
 book.dataset.total=String(leaves.length);
 if(item.kind==='entry'){
  book.dataset.entry=String(item.entry+1);
  book.dataset.part=String(item.part+1);
 }else{delete book.dataset.entry;delete book.dataset.part;}
 prev.disabled=at===0;
 next.disabled=leaves.length>1&&at>=leaves.length-1;
 next.setAttribute('aria-label',at===0?'Open journal':'Next leaf');
 status.textContent=(item.title||(item.kind==='record'?'Keeper’s record':item.kind==='cover'?'Cover':art[item.kind][3]))+' · Leaf '+(at+1)+' of '+leaves.length;
}
function clear(){
 if(animation){animation.cancel();animation=null;}
 for(const old of spread.children)if(old!==shown)old.remove();
 shown.classList.remove('front');
}
function turn(target,animate=true){
 if(target<0||target>=leaves.length)return;
 clear();
 const forward=target>at, fresh=build(leaves[target]);
 // A turn animates this single sheet. The outgoing and incoming sheets
 // never share the viewport, even for one animation frame.
 at=target;shown=fresh;spread.replaceChildren(fresh);controls();
 if(!animate||motion.matches||!fresh.animate)return;
 const angle=forward?'-43deg':'31deg';
 const a=fresh.animate(
  [{transform:'rotateY('+angle+')',filter:'brightness(.6)'},
   {transform:'rotateY(0deg)',filter:'brightness(1)'}],
  {duration:335,easing:'cubic-bezier(.25,.65,.28,1)'}
 );
 animation=a;
 const finish=()=>{if(animation===a)animation=null;};
 a.finished.then(finish,finish);
}
function schedule(){
 if(zoomed())return;
 const size=spread.clientWidth+'x'+spread.clientHeight;
 if(size===dimensions)return;
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{dimensions=size;calculate();});
}
function step(by){
 if(zoomed())return;
 if(leaves.length===1){dimensions=spread.clientWidth+'x'+spread.clientHeight;calculate();}
 turn(at+by);
}
prev.addEventListener('click',()=>{if(now()>=suppress)step(-1);});
next.addEventListener('click',()=>{if(now()>=suppress)step(1);});
spread.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||now()<suppress||zoomed())return;
 if(e.target.closest('a,button,input,textarea,[contenteditable]'))return;
 const selection=window.getSelection();
 if(selection&&!selection.isCollapsed&&spread.contains(selection.anchorNode))return;
 const bounds=spread.getBoundingClientRect();
 const forward=e.clientX>=bounds.left+bounds.width/2;
 step(at===0||forward?1:-1);
});
window.addEventListener('keydown',e=>{
 if(document.querySelector('.dream-dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 if(zoomed())return;
 e.preventDefault();step(e.key==='ArrowRight'?1:-1);
});
book.addEventListener('touchstart',e=>{
 start=null;
 if(e.touches.length!==1||zoomed()){suppress=now()+520;return;}
 const t=e.touches[0];start={id:t.identifier,x:t.clientX,y:t.clientY};
},{passive:true});
book.addEventListener('touchmove',e=>{if(e.touches.length!==1||zoomed()){start=null;suppress=now()+520;}},{passive:true});
book.addEventListener('touchcancel',()=>{start=null;suppress=now()+360;},{passive:true});
book.addEventListener('touchend',e=>{
 const saved=start;start=null;
 if(!saved||e.touches.length||zoomed()||now()<suppress)return;
 const t=[...e.changedTouches].find(x=>x.identifier===saved.id);if(!t)return;
 const dx=t.clientX-saved.x,dy=t.clientY-saved.y;
 if(Math.abs(dx)<32||Math.abs(dx)<Math.abs(dy)*1.18)return;
 if(e.cancelable)e.preventDefault();
 suppress=now()+320;step(dx<0?1:-1);
},{passive:false});
window.addEventListener('resize',schedule,{passive:true});
window.visualViewport?.addEventListener('resize',schedule,{passive:true});
controls();
document.fonts.load('560 24px ArchiveHand').then(()=>{dimensions='';schedule();},schedule);

// Open the working Archive form without an external window or a collapsed anchor.
const dreamDialog=document.querySelector('#dream-letter');
const dreamForm=dreamDialog.querySelector('form');
const dreamSubmit=dreamDialog.querySelector('.dream-submit');
const dreamStatus=dreamDialog.querySelector('.dream-status');
const dreamFallback=dreamDialog.querySelector('.dream-fallback');
let formTrigger=null, sending=false;
spread.addEventListener('click',e=>{
 const trigger=e.target.closest('.letter-link');
 if(!trigger||typeof dreamDialog.showModal!=='function')return;
 e.preventDefault();
 formTrigger=trigger;
 dreamDialog.showModal();
 dreamDialog.querySelector('h1').focus({preventScroll:true});
});
dreamDialog.querySelector('.dream-close').addEventListener('click',()=>dreamDialog.close());
dreamDialog.addEventListener('close',()=>{if(formTrigger?.isConnected)formTrigger.focus({preventScroll:true});});
dreamForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(sending)return;
 const message=dreamForm.elements.message;
 if(!message.value.trim()){
  message.setCustomValidity('Write a few words before sending.');message.reportValidity();return;
 }
 sending=true;dreamSubmit.disabled=true;dreamFallback.hidden=true;
 dreamStatus.textContent='Sending your letter…';
 try{
  const res=await fetch(dreamForm.action,{method:'POST',headers:{Accept:'application/json'},body:new FormData(dreamForm)});
  const result=await res.json();
  if(!res.ok||result.ok===false)throw new Error('Letter not accepted');
  dreamForm.reset();dreamStatus.textContent='Your letter reached the Archive.';
 }catch{
  dreamStatus.textContent='Couldn’t confirm delivery. Your draft is still here.';
  dreamFallback.hidden=false;
 }finally{
  sending=false;dreamSubmit.disabled=false;
 }
});
dreamForm.elements.message.addEventListener('input',e=>e.target.setCustomValidity(''));
