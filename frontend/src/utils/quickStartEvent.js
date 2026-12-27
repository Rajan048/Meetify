export const QUICK_START_EVENT = "meetify:quick-start";

export const requestQuickStart = () => {
  window.dispatchEvent(new CustomEvent(QUICK_START_EVENT));
};
