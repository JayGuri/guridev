'use client';

import { createContext } from 'react';

// Given to a screen when it sits on a 3D monitor, so its window chrome can
// drive the desk: { index, exit(), jump(i) }. Null in flow and on /screens,
// where the traffic lights are only decoration.
export const DeskContext = createContext(null);
