import { create } from "zustand";

type Playback = {
  playing: boolean;
  speed: number;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setSpeed: (speed: number) => void;
};

export const usePlayback = create<Playback>((set) => ({
  playing: false,
  speed: 1,
  play: () => set({ playing: true }),
  pause: () => set({ playing: false }),
  toggle: () => set((state) => ({ playing: !state.playing })),
  setSpeed: (speed) => set({ speed }),
}));
