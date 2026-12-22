// Source video remains local. Frame numbers refer to the first frame after
// the specified cut. Negative = anatomical left, positive = anatomical right.
// Annotated visually, not from detector output. Windows are approximate.
export const clips=[
  {id:'8477582',fps:25,seconds:12,marks:[-41,-69,83,-142,154,-177,196,-210,-238,254,-278],
   quiet:[[12,34],[55,63],[114,135],[260,272]]},
  {id:'4806559',fps:25,seconds:12,marks:[15,-30,48,-63,-72,85,-105,-111,129,-158,-189,198,-218,223,-231,236,-261,267],
   quiet:[[174,182],[280,299]]},
  {id:'8472362',fps:25,seconds:14,marks:[-9,-32,46,-78,114,-169,180,-192,-215,232,-252,265,317,-332,343],
   quiet:[[52,70],[144,162],[272,290]]},
  {id:'8477582-b',fps:25,start:17,seconds:12,
   marks:[-36,48,-60,110,-126,141,-168,180,-191,246,-261],quiet:[[17,29],[94,102],[149,161],[204,216]]},
  {id:'8477582-c',fps:25,start:30,seconds:12,reserve:true,
   marks:[-36,54,-79,93,-104,-126,140,-153,186,-196,-216,228,-280,291],
   quiet:[[20,28],[61,71],[165,179],[253,271]]},
  // Cropped gloves, orbiting camera and diagonal combinations: stress tests.
  // Keep them out of the count of straight punches directed at the lens.
  {id:'9944379',fps:24,seconds:11},
  {id:'9944393',fps:24,start:8,seconds:11},
  {id:'8402115',fps:30,seconds:6}
]
