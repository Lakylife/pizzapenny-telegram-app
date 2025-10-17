// frontend/src/utils/numberFormat.ts

/**
 * Formats numbers with smart decimal and thousand display:
 * - Values < 100K: max 2 decimal places
 * - Values >= 100K: no decimals
 * - Uses locale formatting with appropriate separators
 */
export function formatTokenAmount(value: number): string {
  if (value >= 100000) {
    // Values 100K+ -> no decimals
    return Math.round(value).toLocaleString();
  } else {
    // Values < 100K -> max 2 decimals
    const rounded = Math.round(value * 100) / 100;
    return rounded.toLocaleString(undefined, { 
      minimumFractionDigits: 0,
      maximumFractionDigits: 2 
    });
  }
}

/**
 * Formats large numbers with K/M suffixes for compact display
 */
export function formatCompactNumber(value: number): string {
  if (value >= 1000000) {
    return (Math.round(value / 10000) / 100) + 'M';
  } else if (value >= 1000) {
    return (Math.round(value / 10) / 100) + 'K';
  } else {
    return formatTokenAmount(value);
  }
}

export default { formatTokenAmount, formatCompactNumber };