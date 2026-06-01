import { analyzeVoice, VoiceData } from "./src/agent/voiceAnalyzer.js";

const testData: VoiceData[] = [
  {
    pitch: 120,
    volume: 50,
    speech_rate: "normal",
    pauses: 0,
    pause_duration: 0,
    pitch_variation: 10,
    response_delay: 500
  },
  {
    pitch: 280,
    volume: 80,
    speech_rate: "rápida",
    pauses: 1,
    pause_duration: 200,
    pitch_variation: 60,
    response_delay: 200
  },
  {
    pitch: 150,
    volume: 40,
    speech_rate: "lenta",
    pauses: 5,
    pause_duration: 3000,
    pitch_variation: 20,
    response_delay: 2500
  }
];

testData.forEach((data, index) => {
  console.log(`--- Test Case ${index + 1} ---`);
  const result = analyzeVoice(data);
  console.log(`Indicator: ${result.indicator}`);
  console.log(`Summary: ${result.summary}`);
  console.log(`Messages: ${result.messages.join(", ")}`);
  console.log("\n");
});
