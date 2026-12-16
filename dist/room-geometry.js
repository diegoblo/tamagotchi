export const basketOpenings = {
  front: [{ x: .30, y: .103, rim: .069, width: .32 }, { x: .68, y: .207, rim: .185, width: .32 }],
  rear: [{ x: .70, y: .09, rim: .064, width: .34 }, { x: .26, y: .187, rim: .166, width: .32 }],
  angle: [{ x: .30, y: .10, rim: .075, width: .37 }, { x: .69, y: .225, rim: .193, width: .34 }]
};

export function floorLimit(point, room, backdrop, { corner = false, decorated = false, foot = 0 } = {}) {
  const scale = Math.max(room.width / backdrop.width, room.height / backdrop.height);
  const imageWidth = backdrop.width * scale;
  const imageHeight = backdrop.height * scale;
  const imageX = (point.x / 100 * room.width + (imageWidth - room.width) / 2) / imageWidth;
  const floor = corner ? .678 + .21 * Math.abs(imageX - .5) : decorated ? .674 : .698;
  return Math.max(2, 100 * ((1 - floor) * imageHeight - foot - 5) / room.height);
}
