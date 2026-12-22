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
const levelBooks=level=>books.filter(b=>b.level===level);
// 学会那天之后，在第 1、2、3、4、5、6、7、9、11、13、15、18、21、24、27 天复习。这里记的是两次之间隔几天。
const REVIEWS=[1,1,1,1,1,1,1,2,2,2,2,3,3,3,3],GROUP=5,FOREVER='9999-12-31';
