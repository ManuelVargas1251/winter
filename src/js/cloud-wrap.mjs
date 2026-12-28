export function getCloudWrapBounds({
  depth,
  width,
  safetyMargin = 120,
  depthFactor = 0.12
}) {
  const right = safetyMargin + Math.abs(depth) * depthFactor + width;
  return { left: -right, right };
}

export function wrapCloudPosition(position, cloud) {
  const { left, right } = getCloudWrapBounds(cloud);
  return position > right ? position - (right - left) : position;
}
