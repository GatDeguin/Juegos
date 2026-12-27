import fs from 'node:fs'
fs.mkdirSync('src/crecida/audio',{recursive:true})
for(const name of ['tierra','puente','agua','bufido','trueno']){
  const wem=fs.readFileSync('qa/crecida/wem/Windows/'+name+'-mix.wem')
  let i=12
  while(i<wem.length&&wem.toString('ascii',i,i+4)!=='data')i+=8+wem.readUInt32LE(i+4)
  if(i>=wem.length||wem.readUInt16LE(22)!==1||wem.readUInt32LE(24)!==24000||wem.readUInt16LE(34)!==16)throw Error('Se esperaba PCM mono a 24 kHz')
  fs.writeFileSync('src/crecida/audio/'+name+'.pcm',wem.subarray(i+8,i+8+wem.readUInt32LE(i+4)))
}
