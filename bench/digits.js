// How many decimals a panel meter shows for a value in volts or milliamps
export const digitsOf = (v) => (Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 ? 1 : 0);
