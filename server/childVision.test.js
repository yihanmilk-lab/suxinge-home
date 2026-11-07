import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeChildDrawing } from './childVision.js';
test('vision sends bounded inline image and rejects remote urls',async()=>{let payload;const result=await describeChildDrawing('data:image/jpeg;base64,YWJj',{env:{VIDEO_API_KEY:'test',VIDEO_BASE_URL:'https://example.test/v4'},fetchImpl:async(url,init)=>{payload=JSON.parse(init.body);return {ok:true,json:async()=>({choices:[{message:{content:'画面里有一只猫。'}}]})}}});assert.equal(result,'画面里有一只猫。');assert.equal(payload.messages[1].content[1].image_url.url,'YWJj');await assert.rejects(()=>describeChildDrawing('https://example.test/a.jpg',{env:{}}));});
