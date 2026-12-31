import { AppliedChemistryLab } from './AppliedChemistryLab';
import { BohrSpectrumLab } from './BohrSpectrumLab';
import { CarnotThermoLab } from './CarnotThermoLab';
import { ElectrostaticsLab } from './ElectrostaticsLab';
import { EquilibriumLab } from './EquilibriumLab';
import { FaradayTransformerLab } from './FaradayTransformerLab';
import { GalvanicCellLab } from './GalvanicCellLab';
import { GasLawsLab } from './GasLawsLab';
import { GravitySatelliteLab } from './GravitySatelliteLab';
import { HumidityDewPointLab } from './HumidityDewPointLab';
import { IndustrialChemistryLab } from './IndustrialChemistryLab';
import { LensPrismLab } from './LensPrismLab';
import { LogicGateLab } from './LogicGateLab';
import { MagnetismLorentzLab } from './MagnetismLorentzLab';
import { NewtonianLab } from './NewtonianLab';
import { NuclearDecayLab } from './NuclearDecayLab';
import { OhmsCircuitLab } from './OhmsCircuitLab';
import { OpticsInterferenceLab } from './OpticsInterferenceLab';
import { OrganicIsomerLab } from './OrganicIsomerLab';
import { PendulumEnergyLab } from './PendulumEnergyLab';
import { PeriodicTrendsLab } from './PeriodicTrendsLab';
import { PhBufferLab } from './PhBufferLab';
import { PhotoelectricLab } from './PhotoelectricLab';
import { ProjectileLab } from './ProjectileLab';
import { StandardSolutionLab } from './StandardSolutionLab';
import { TitrationLab } from './TitrationLab';
import { VectorRiverLab } from './VectorRiverLab';
import { VernierScrewLab } from './VernierScrewLab';
import { WaveDopplerLab } from './WaveDopplerLab';
import { WorkEnergySpringLab } from './WorkEnergySpringLab';
import { YoungsModulusLab } from './YoungsModulusLab';

/**
 * Registry mapping topic.id -> custom interactive HTML5 Canvas Lab component.
 * Populated step by step across Physics & Chemistry chapters.
 */
export const customLabRegistry = {
  'parallelogram-law-vectors': VectorRiverLab,
  'projectile-motion': ProjectileLab,
  'banking-of-roads': NewtonianLab,
  'simple-pendulum': PendulumEnergyLab,
  'orbital-velocity-satellite': GravitySatelliteLab,
  'beats-frequency': WaveDopplerLab,
  'carnot-engine-efficiency': CarnotThermoLab,
  'coulombs-law': ElectrostaticsLab,
  'ohms-law': OhmsCircuitLab,
  'youngs-double-slit': OpticsInterferenceLab,
  'einstein-photoelectric-effect': PhotoelectricLab,
  'logic-gates-boolean': LogicGateLab,
  'bohr-model': BohrSpectrumLab,
  'ionization-energy-trend': PeriodicTrendsLab,
  'chemical-equilibrium-kp-kc': EquilibriumLab,
  'ph-and-buffer-henderson': PhBufferLab,
  'gas-laws': GasLawsLab,
  'acid-base-titration': TitrationLab,
  'alkane-combustion-reaction': OrganicIsomerLab,
  'nernst-equation': GalvanicCellLab,
  'vernier-calipers-measurement': VernierScrewLab,
  'youngs-modulus': YoungsModulusLab,
  'kinetic-and-potential-energy': WorkEnergySpringLab,
  'relative-humidity-dewpoint': HumidityDewPointLab,
  'lorentz-magnetic-force': MagnetismLorentzLab,
  'faradays-law-induction': FaradayTransformerLab,
  'prism-minimum-deviation': LensPrismLab,
  'radioactive-decay-law': NuclearDecayLab,
  'standard-solution-preparation': StandardSolutionLab,
  'vinegar-fermentation-reaction': AppliedChemistryLab,
  'contact-process-sulfuric': IndustrialChemistryLab,
};
