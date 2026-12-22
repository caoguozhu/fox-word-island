const paths={
back:'M19 12H5M11 6l-6 6 6 6',next:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6L6 18',arrow:'M5 12h14M13 6l6 6-6 6',
sound:'M4 9.500h3.500L12 5.500v13L7.500 14.500H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
print:'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
gear:'M4 7h10M18 7h2M4 17h2M10 17h10M14 4.500v5M10 14.500v5',
undo:'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3',
family:'M3 5h18v12H11l-5 4v-4H3zM8 11h.1M12 11h.1M16 11h.1'
};
const icon=(k,s=24)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
// 图片地址写在这里，打安卓包时 tools/build_html.py 会换成内嵌图片
const pics={desk:'art/desk.webp',hero:'art/hero.webp',pen:'art/pen.webp'};
const pic=(k,cls)=>`<img class="${cls}" src="${pics[k]}" alt="" draggable="false">`;
