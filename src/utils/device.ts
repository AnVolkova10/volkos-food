// A computer, for the app: a mouse or a trackpad that can hover. A phone or a tablet is held in the hand and touched.
export const onComputer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
