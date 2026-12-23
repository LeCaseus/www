import { init_shell, init_specimen_viewers } from "./shared.js";

init_shell();
init_specimen_viewers(
  "/thesis_massager.glb",
  false,
  '[data-specimen-viewer="massager"]',
);
init_specimen_viewers(
  "/generic_laptop.glb",
  false,
  '[data-specimen-viewer="laptop"]',
);
