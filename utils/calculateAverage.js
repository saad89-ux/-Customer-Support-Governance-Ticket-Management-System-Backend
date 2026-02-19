/**
 * Calculate running average correctly
 * Formula: newAvg = ((oldAvg * oldCount) + newValue) / (oldCount + 1)
 */
export const calculateRunningAverage = (oldAverage, oldCount, newValue) => {
  if (oldCount === 0) return newValue;
  return ((oldAverage * oldCount) + newValue) / (oldCount + 1);
};
