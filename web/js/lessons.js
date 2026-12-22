const stageNames=['小学','初中','高中'],lessons=[],wordMap=new Map();
const books=bookData.map((b,bi)=>{
 let total=0;
 const units=b.units.map(([num,title,entries],ui)=>{
  const words=entries.map(([en,cn,sound,id])=>{
    if(wordMap.has(id))throw Error('词库编号重复：'+id);
    const word={id,en,cn,sound,bi,ui};
    wordMap.set(id,word);return word;
  });
  total+=words.length;
  const groups=[];
  for(let start=0;start<words.length;){
    const remaining=words.length-start;
    const n=remaining>8&&remaining<12?Math.ceil(remaining/2):Math.min(8,remaining);
    const part=words.slice(start,start+n);
    const topic=lessons.length;
    for(const w of part)w.topic=topic;
    const group=groups.length+1;
    const name=b.name+' · '+num+' · 第'+group+'组';
    lessons.push({name,topic,bi,ui,group,words:part});
    groups.push(topic);start+=n;
  }
  return {num,title,groups,words}
 });
 return {...b,bi,units,total}
});
const textOf=id=>wordMap.get(id).en;
const spelling=id=>textOf(id).replace(/[^a-zA-Z]/g,'').toLowerCase();
const levelBooks=level=>books.filter(b=>b.level===level);
const counts=items=>items.filter(w=>db.cards[w.id]&&!db.cards[w.id].wrong).length;
const overall=wordMap.size;
