import { AppliedChemistryLab } from './AppliedChemistryLab';
import { BohrSpectrumLab } from './BohrSpectrumLab';
import { CarnotThermoLab } from './CarnotThermoLab';
import { ChaseKinematicsLab } from './ChaseKinematicsLab';
import { CrossProduct3DLab } from './CrossProduct3DLab';
import { DotProductLab } from './DotProductLab';
import { ElectrostaticsLab } from './ElectrostaticsLab';
import { EquilibriumLab } from './EquilibriumLab';
import { FaradayTransformerLab } from './FaradayTransformerLab';
import { FreeFallLab } from './FreeFallLab';
import { GalvanicCellLab } from './GalvanicCellLab';
import { GasLawsLab } from './GasLawsLab';
import { GravitySatelliteLab } from './GravitySatelliteLab';
import { HumidityDewPointLab } from './HumidityDewPointLab';
import { InclinedProjectile3DLab } from './InclinedProjectile3DLab';
import { IndoorDrone3DLab } from './IndoorDrone3DLab';
import { IndustrialChemistryLab } from './IndustrialChemistryLab';
import { KinematicsExamHubLab } from './KinematicsExamHubLab';
import { KinematicsSuvatLab } from './KinematicsSuvatLab';
import { LogicGateLab } from './LogicGateLab';
import { MagnetismLorentzLab } from './MagnetismLorentzLab';
import { NewtonianLab } from './NewtonianLab';
import { NuclearDecayLab } from './NuclearDecayLab';
import { OhmsCircuitLab } from './OhmsCircuitLab';
import { OpticsInterferenceLab } from './OpticsInterferenceLab';
import { OpticsRefraction3DLab } from './optics/OpticsRefraction3DLab';
import { OpticsReflection3DLab } from './optics/OpticsReflection3DLab';
import { OpticsPlaneMirrorGeometry3DLab } from './optics/OpticsPlaneMirrorGeometry3DLab';
import { OpticsSphericalMirror3DLab } from './optics/OpticsSphericalMirror3DLab';
import { OpticsRefractionProofs3DLab } from './optics/OpticsRefractionProofs3DLab';
import { OpticsFermat3DLab } from './optics/OpticsFermat3DLab';
import { OpticsPrismAnatomy3DLab } from './optics/OpticsPrismAnatomy3DLab';
import { OpticsPrismSpectrometer3DLab } from './optics/OpticsPrismSpectrometer3DLab';
import { OpticsDispersion3DLab } from './optics/OpticsDispersion3DLab';
import { OpticsDepthWindow3DLab } from './optics/OpticsDepthWindow3DLab';
import { OpticsSphericalSurface3DLab } from './optics/OpticsSphericalSurface3DLab';
import { OpticsThinLens3DLab } from './optics/OpticsThinLens3DLab';
import { OpticsNewtonDisplacement3DLab } from './optics/OpticsNewtonDisplacement3DLab';
import { OpticsAberration3DLab } from './optics/OpticsAberration3DLab';
import { OpticsEyeDefects3DLab } from './optics/OpticsEyeDefects3DLab';
import { OpticsInstruments3DLab } from './optics/OpticsInstruments3DLab';
import { OpticsTerrestrialGalilean3DLab } from './optics/OpticsTerrestrialGalilean3DLab';
import { OpticsCameraProjector3DLab } from './optics/OpticsCameraProjector3DLab';
import { OpticsRainbowResolving3DLab } from './optics/OpticsRainbowResolving3DLab';
import { OpticsExamHubLab } from './optics/OpticsExamHubLab';
import { OrganicIsomerLab } from './OrganicIsomerLab';
import { PendulumEnergyLab } from './PendulumEnergyLab';
import { PeriodicTrendsLab } from './PeriodicTrendsLab';
import { PhBufferLab } from './PhBufferLab';
import { PhotoelectricLab } from './PhotoelectricLab';
import { Projectile3DArenaLab } from './Projectile3DArenaLab';
import { ProjectileLab } from './ProjectileLab';
import { RainUmbrellaLab } from './RainUmbrellaLab';
import { RiverBoatKinematicsLab } from './RiverBoatKinematicsLab';
import { StandardSolutionLab } from './StandardSolutionLab';
import { TitrationLab } from './TitrationLab';
import { UniformCircularMotionLab } from './UniformCircularMotionLab';
import { VectorBasicsLab } from './VectorBasicsLab';
import { VectorCalculusLab } from './VectorCalculusLab';
import { VectorParallelogramLab } from './VectorParallelogramLab';
import { VectorPolygonLab } from './VectorPolygonLab';
import { VectorResolutionLawnLab } from './VectorResolutionLawnLab';
import { VernierScrewLab } from './VernierScrewLab';
import { VerticalLoop3DLab } from './VerticalLoop3DLab';
import { WaveDopplerLab } from './WaveDopplerLab';
import { WaveMechanicsProLab } from './WaveMechanicsProLab';
import { WorkEnergySpringLab } from './WorkEnergySpringLab';
import { YoungsModulusLab } from './YoungsModulusLab';

/**
 * Registry mapping topic.id -> custom interactive HTML5 Canvas Lab component.
 * Populated step by step across Physics & Chemistry chapters.
 */
export const customLabRegistry = {
  'vector-basics-types': VectorBasicsLab,
  'vector-triangle-polygon-law': VectorPolygonLab,
  'parallelogram-law-vectors': VectorParallelogramLab,
  'vector-resolution-lawn-roller': VectorResolutionLawnLab,
  'vector-dot-product': DotProductLab,
  'vector-cross-product-3d': CrossProduct3DLab,
  'vector-calculus-grad-div-curl': VectorCalculusLab,
  'river-boat-velocity': RiverBoatKinematicsLab,
  'rain-umbrella-relative-velocity': RainUmbrellaLab,
  'equations-of-motion': KinematicsSuvatLab,
  'free-fall-air-vacuum': FreeFallLab,
  'chase-meeting-kinematics': ChaseKinematicsLab,
  'projectile-motion': ProjectileLab,
  'projectile-3d-arena': Projectile3DArenaLab,
  'inclined-projectile-3d': InclinedProjectile3DLab,
  'indoor-drone-3d-kinematics': IndoorDrone3DLab,
  'circular-centripetal-acceleration': UniformCircularMotionLab,
  'vertical-loop-coaster-3d': VerticalLoop3DLab,
  'kinematics-exam-hub': KinematicsExamHubLab,
  'banking-of-roads': NewtonianLab,
  'simple-pendulum': PendulumEnergyLab,
  'orbital-velocity-satellite': GravitySatelliteLab,
  'wave-velocity-equation': WaveMechanicsProLab,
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
  'prism-minimum-deviation': OpticsPrismSpectrometer3DLab,
  'optics-reflection-laws': OpticsReflection3DLab,
  'optics-plane-mirror-geometry': OpticsPlaneMirrorGeometry3DLab,
  'optics-spherical-mirrors': OpticsSphericalMirror3DLab,
  'optics-refraction-proofs': OpticsRefractionProofs3DLab,
  'optics-fermat-principle': OpticsFermat3DLab,
  'optics-prism-anatomy': OpticsPrismAnatomy3DLab,
  'optics-dispersion-cauchy': OpticsDispersion3DLab,
  'optics-depth-fish-window': OpticsDepthWindow3DLab,
  'snells-law-refraction': OpticsRefraction3DLab,
  'optics-spherical-surface': OpticsSphericalSurface3DLab,
  'thin-lens-equation': OpticsThinLens3DLab,
  'optics-newton-displacement': OpticsNewtonDisplacement3DLab,
  'optics-aberration-achromatic': OpticsAberration3DLab,
  'optics-eye-defects': OpticsEyeDefects3DLab,
  'optics-instruments': OpticsInstruments3DLab,
  'optics-terrestrial-galilean': OpticsTerrestrialGalilean3DLab,
  'optics-camera-projector': OpticsCameraProjector3DLab,
  'optics-rainbow-resolving': OpticsRainbowResolving3DLab,
  'optics-master-hub': OpticsExamHubLab,
  'radioactive-decay-law': NuclearDecayLab,
  'standard-solution-preparation': StandardSolutionLab,
  'vinegar-fermentation-reaction': AppliedChemistryLab,
  'contact-process-sulfuric': IndustrialChemistryLab,
};
