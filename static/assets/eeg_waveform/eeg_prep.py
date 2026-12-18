# Source: EEG Motor Movement/Imagery Dataset v1.0.0 (PhysioNet)
# https://physionet.org/content/eegmmidb/1.0.0/
# License: Open Data Commons Attribution License v1.0
#
# wget https://physionet.org/content/eegmmidb/1.0.0/S001R02.edf
# 
# Citation:
# Schalk, G. (2009). EEG Motor Movement/Imagery Dataset (version 1.0.0).
# PhysioNet. RRID:SCR_007345. https://doi.org/10.13026/C28G6P
#
# Schalk, G., McFarland, D.J., Hinterberger, T., Birbaumer, N.,
# Wolpaw, J.R. BCI2000: A General-Purpose Brain-Computer Interface (BCI)
# System. IEEE Transactions on Biomedical Engineering 51(6):1034-1043,
# 2004. http://www.ncbi.nlm.nih.gov/pubmed/15188875
#
# Pollard, T., Moody, B. E., Lehman, L., Gow, B., Fernandes, C., Xie, C.,
# Johnson, A., Mark, R. G., & Heldt, T. (2026). PhysioNet as a global
# platform for biomedical research. Nature Health.
# https://doi.org/10.1038/s44360-026-00096-z

import json
import mne
import numpy as np

sample_rate = 160
raw = mne.io.read_raw_edf("S001R02.edf", preload=True, verbose=False)
raw.pick(["Oz.."])
raw.filter(1, 40, verbose=False)

samples = raw.get_data()[0][sample_rate * 10 : sample_rate * 20]
samples = samples - samples.mean()
samples = np.clip(samples / np.percentile(abs(samples), 99), -1, 1)

with open("static/assets/eeg_waveform/eeg_loop.json", "w") as eeg_file:
    json.dump({"samples": [round(float(s), 3) for s in samples]}, eeg_file)
