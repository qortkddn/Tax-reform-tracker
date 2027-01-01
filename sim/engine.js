// index.html의 계산 함수를 그대로 잘라와 Node에서 쓴다 (사이트와 같은 엔진)
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const js=src.slice(src.indexOf('var W=10000'));
function grab(name){const re=new RegExp('(?:^|\\n)(function '+name+'\\([\\s\\S]*?)\\n(?=function |var |/\\*|$)');const m=js.match(re);if(!m)throw Error('no '+name);return m[1]}
function grabVar(name){const m=js.match(new RegExp('\\nvar '+name+'=([\\s\\S]*?);\\n'));if(!m)throw Error('no var '+name);return 'var '+name+'='+m[1]+';'}
const code=[grabVar('CB'),'var BR='+js.match(/var BR=(\[\[[^;]*);/)[1]+';',
 ...['propStd','rprRate','propSp','prop','band','compMulti','comp','prog'].map(grab),
 'module.exports={comp,compMulti,prop,band,CB,prog,propStd};'].join('\n');
const m={exports:{}};new Function('module',code)(m);module.exports=m.exports;
