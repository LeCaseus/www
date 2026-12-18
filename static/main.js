import {
  init_shell,
  init_typewriter,
  init_specimen_viewers,
  init_relative_timestamps,
  init_eeg_trace,
} from "/shared.js";

init_shell();
init_typewriter();
init_specimen_viewers("/assets/exploded-skull.glb", true);
init_relative_timestamps();
init_eeg_trace();
