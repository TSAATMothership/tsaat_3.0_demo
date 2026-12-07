'use strict';
// Check each topic separately so decoding does not keep every video in memory.
const path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const {topics}=require('../src/structure.json');
const assert=require('node:assert/strict');
const previews=require('../src/walkthrough-previews.json');
assert.deepEqual(Object.keys(previews).sort(),Object.keys(topics).sort());
assert.equal(new Set(Object.values(previews)).size,Object.keys(topics).length,'Every walkthrough has a topic-specific preview');
const sampleDates=new Set(require('../practice-lab/source-manifest.json').snapshots.map(snapshot=>snapshot.date));
for(const topic of Object.keys(topics)){
  const film=require('../assets/'+topic+'-walkthrough.json');
  assert.ok(sampleDates.has(film.startingScope.date) && film.startingScope.managedNetwork,topic+' starting scope');
  assert.ok(film.dataChecks.length>0 && film.dataChecks.every(check=>sampleDates.has(check.date) && check.rows>0 && check.example.trim()),topic+' sample records');
  assert.equal(film.preview.text,previews[topic]);
  assert.equal(film.narration.cueCount,1+film.scenes.reduce((n,scene)=>n+scene.captions.length,0),topic+' narration cues');
  execFileSync(process.execPath,[path.join(__dirname,topic==='scope'?'scope-video.cjs':'topic-video.cjs'),topic],{cwd:root,stdio:'inherit'});
}
