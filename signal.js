import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function fetchForexData() {
  const url = `https://www.alphavantage.co/query?function=FX_DAILY&from_symbol=EUR&to_symbol=USD&outputsize=compact&apikey=${process.env.ALPHA_VANTAGE_KEY}`;
  const res = await fetch(url);
  const data = await res.json();

  const series = data['Time Series FX (Daily)'];
  if (!series) throw new Error(`Alpha Vantage error: ${JSON.stringify(data)}`);

  return Object.entries(series).slice(0, 30).map(([time, v]) => ({
    time,
    open:  parseFloat(v['1. open']),
    high:  parseFloat(v['2. high']),
    low:   parseFloat(v['3. low']),
    close: parseFloat(v['4. close']),
  }));
}

async function analyzeWithClaude(candles) {
  const table = candles
    .map(c => `${c.time} | O:${c.open} H:${c.high} L:${c.low} C:${c.close}`)
    .join('\n');

  const message = await client.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `You are a forex trading analyst. Analyze the following EUR/USD daily OHLCV data (most recent first) and provide:
1. Signal: BUY, SELL, or HOLD
2. Key observations (2-3 bullet points)
3. Entry price, stop loss, and take profit if signal is BUY or SELL

Data:
${table}`,
    }],
  });

  return message.content[0].text;
}

async function main() {
  console.log('Fetching EUR/USD 1H candles from Alpha Vantage...');
  const candles = await fetchForexData();
  console.log(`Got ${candles.length} candles. Sending to Claude...\n`);

  const signal = await analyzeWithClaude(candles);
  console.log('=== EUR/USD DAILY SIGNAL ===\n');
  console.log(signal);
}

main().catch(err => { console.error(err.message); process.exit(1); });
