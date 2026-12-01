export const PRISM_CURRENCIES = [
  { code: 'GHS', label: '🇬🇭 Ghana Cedis (GHS)', rateFromUsd: 15.0 },
  { code: 'SOUL', label: '🪙 SOUL (Sovereign Coin)', rateFromUsd: 37.5 },
  { code: 'USD', label: '🇺🇸 US Dollars (USD)', rateFromUsd: 1.0 },
  { code: 'EUR', label: '🇪🇺 Euro (EUR)', rateFromUsd: 0.92 },
  { code: 'GBP', label: '🇬🇧 British Pounds (GBP)', rateFromUsd: 0.79 },
  { code: 'NGN', label: '🇳🇬 Nigerian Naira (NGN)', rateFromUsd: 1550.0 },
  { code: 'KES', label: '🇰🇪 Kenyan Shilling (KES)', rateFromUsd: 129.0 },
  { code: 'ZAR', label: '🇿🇦 South African Rand (ZAR)', rateFromUsd: 18.2 },
  { code: 'CAD', label: '🇨🇦 Canadian Dollar (CAD)', rateFromUsd: 1.38 },
  { code: 'AUD', label: '🇦🇺 Australian Dollar (AUD)', rateFromUsd: 1.52 },
  { code: 'JPY', label: '🇯🇵 Japanese Yen (JPY)', rateFromUsd: 153.0 },
  { code: 'CNY', label: '🇨🇳 Chinese Yuan (CNY)', rateFromUsd: 7.24 },
  { code: 'INR', label: '🇮🇳 Indian Rupee (INR)', rateFromUsd: 84.0 },
  { code: 'AED', label: '🇦🇪 UAE Dirham (AED)', rateFromUsd: 3.67 },
  { code: 'SAR', label: '🇸🇦 Saudi Riyal (SAR)', rateFromUsd: 3.75 },
  { code: 'XOF', label: '🌍 West African CFA (XOF)', rateFromUsd: 604.0 },
  { code: 'XAF', label: '🌍 Central African CFA (XAF)', rateFromUsd: 604.0 },
  { code: 'ETH', label: '🦊 ETH (Ethereum)', rateFromUsd: 0.00032 },
  { code: 'USDT', label: '🦊 USDT (Tether)', rateFromUsd: 1.0 },
  { code: 'USDC', label: '🦊 USDC (USD Coin)', rateFromUsd: 1.0 },
  { code: 'DAI', label: '🦊 DAI (Dai)', rateFromUsd: 1.0 },
  { code: 'WBTC', label: '🦊 WBTC (Wrapped BTC)', rateFromUsd: 0.000011 },
  { code: 'stETH', label: '🦊 stETH (Staked ETH)', rateFromUsd: 0.00032 },
  { code: 'POL', label: '🦊 POL (Polygon)', rateFromUsd: 1.85 },
  { code: 'BNB', label: '🦊 BNB (BNB Chain)', rateFromUsd: 0.0016 },
  { code: 'ARB', label: '🦊 ARB (Arbitrum)', rateFromUsd: 1.35 },
  { code: 'OP', label: '🦊 OP (Optimism)', rateFromUsd: 0.62 },
  { code: 'LINK', label: '🦊 LINK (Chainlink)', rateFromUsd: 0.072 },
  { code: 'UNI', label: '🦊 UNI (Uniswap)', rateFromUsd: 0.11 },
];

export function formatPrismAmount(usdAmount, code) {
  const item = PRISM_CURRENCIES.find((c) => c.code === code) || PRISM_CURRENCIES[0];
  const val = usdAmount * item.rateFromUsd;
  if (['ETH', 'WBTC', 'stETH', 'BNB'].includes(code)) return `${val.toFixed(5)} ${code}`;
  if (['USDT', 'USDC', 'DAI', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'POL', 'ARB', 'OP', 'LINK', 'UNI'].includes(code)) return `${val.toFixed(2)} ${code}`;
  return `${Math.round(val).toLocaleString()} ${code}`;
}
