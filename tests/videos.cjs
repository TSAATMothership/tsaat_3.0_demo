'use strict';
// Check each topic separately so decoding does not keep every video in memory.
const path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const {topics}=require('../src/structure.json');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto'), fs=require('node:fs');
const labHash=createHash('sha256').update(fs.readFileSync(path.join(root,'guide/TSAAT-Practice-Lab.html'))).digest('hex');
const previews=require('../src/walkthrough-previews.json');
const overviewNarrator=require('../assets/overview-videos.json').what.narration;
assert.deepEqual(Object.keys(previews).sort(),Object.keys(topics).sort());
assert.equal(new Set(Object.values(previews)).size,Object.keys(topics).length,'Every walkthrough has a topic-specific preview');
const sampleDates=new Set(require('../practice-lab/source-manifest.json').snapshots.map(snapshot=>snapshot.date));
for(const topic of Object.keys(topics)){
  const film=require('../assets/'+topic+'-walkthrough.json');
  assert.equal(film.sha256,labHash,topic+' was recorded against a different practice lab');
  const workflow=require('../scripts/walkthroughs/'+topic+'.cjs');
  assert.deepEqual(film.scenes.map(scene=>scene.captions),workflow.scenes.map(scene=>scene.captions),topic+' recorded instructions differ from the walkthrough');
  assert.ok(sampleDates.has(film.startingScope.date) && film.startingScope.managedNetwork,topic+' starting scope');
  assert.ok(film.dataChecks.length>0 && film.dataChecks.every(check=>sampleDates.has(check.date) && check.rows>0 && check.example.trim()),topic+' sample records');
  assert.equal(film.preview.text,previews[topic]);
  assert.equal(film.narration.voice,overviewNarrator.voice,topic+' narrator');
  assert.equal(film.narration.locale,overviewNarrator.locale,topic+' narration language');
  assert.deepEqual(film.narration.blend,overviewNarrator.blend,topic+' voice blend');
  assert.equal(film.narration.speed,overviewNarrator.speed,topic+' speaking pace');
  assert.equal(film.narration.sentenceGapSeconds,overviewNarrator.sentenceGapSeconds,topic+' sentence pauses');
  assert.match(film.narration.masterSha256,/^[a-f0-9]{64}$/,topic+' narration master');
  assert.equal(film.audioDelivery.bitrateKbps,192,topic+' AAC target bitrate');
  assert.ok(film.audioDelivery.truePeakDbtp<=-1,topic+' encoded audio headroom');
  assert.equal(film.narration.cueCount,1+film.scenes.reduce((n,scene)=>n+scene.captions.length,0),topic+' narration cues');
  execFileSync(process.execPath,[path.join(__dirname,topic==='scope'?'scope-video.cjs':'topic-video.cjs'),topic],{cwd:root,stdio:'inherit'});
}
