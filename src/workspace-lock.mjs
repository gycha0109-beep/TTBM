import {existsSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
export function workspaceLock(file){
 const pid=process.pid;
 if(existsSync(file)){let old;try{old=Number(readFileSync(file,'utf8'))}catch{}if(!Number.isSafeInteger(old)||old<=0)throw Error('저장 공간 잠금 상태를 확인해야 합니다.');if(Number.isSafeInteger(old)&&old>0){try{process.kill(old,0);throw Error('다른 TTBM 기록 프로그램이 이미 이 자료를 열었습니다.')}catch(e){if(e.code!=='ESRCH')throw e}}if(existsSync(file))unlinkSync(file)}
 writeFileSync(file,String(pid),{flag:'wx'});
 const release=()=>{try{if(Number(readFileSync(file,'utf8'))===pid)unlinkSync(file)}catch{}};
 process.once('exit',release);return release
}

