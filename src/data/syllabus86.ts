import { ExamScope, PriorityLevel, SubjectKey, SyllabusChapterDef } from '../types';

interface RawChapter {
  name: string;
  scope?: ExamScope;
  main: PriorityLevel;
  adv: PriorityLevel;
  lec: number;
  subtopics: string[];
}

const RAW_PHYSICS: RawChapter[] = [
  { name: 'Mathematical Tools', scope: 'Partial', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Vectors & Resolution', 'Differentiation Rules', 'Integration Basics', 'Graphs & Slopes'] },
  { name: 'Error in Measurement', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Significant Figures', 'Error Propagation', 'Vernier Callipers', 'Screw Gauge'] },
  { name: 'Unit and Dimensions', main: 'High', adv: 'Low', lec: 4, subtopics: ['SI Units', 'Dimensional Analysis', 'Homogeneity Principle'] },
  { name: 'Motion in a Straight Line', main: 'Medium', adv: 'Medium', lec: 8, subtopics: ['Kinematics Equations', 'x-t, v-t, a-t Graphs', 'Motion Under Gravity', 'Variable Acceleration'] },
  { name: 'Motion in a Plane', main: 'Medium', adv: 'Medium', lec: 7, subtopics: ['Ground-to-Ground Projectile', 'Inclined Plane Projectile', '2D Kinematics'] },
  { name: 'Relative Motion', main: 'Low', adv: 'Medium', lec: 5, subtopics: ['River-Boat Problems', 'Rain-Man Problems', 'Minimum Separation'] },
  { name: 'Laws of Motion', main: 'Medium', adv: 'High', lec: 10, subtopics: ['Free Body Diagrams', 'Constraint Motion', 'Friction (Static & Kinetic)', 'Pseudo Force'] },
  { name: 'Work Energy Power', main: 'Medium', adv: 'High', lec: 8, subtopics: ['Work-Energy Theorem', 'Conservative Forces & Potential Energy', 'Vertical Circular Motion', 'Power'] },
  { name: 'Circular Motion', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Centripetal & Tangential Acceleration', 'Banking of Roads', 'Conical Pendulum'] },
  { name: 'Center of Mass', main: 'Medium', adv: 'High', lec: 9, subtopics: ['COM of Continuous Bodies', 'Conservation of Linear Momentum', 'Elastic & Inelastic Collisions', 'Variable Mass Systems'] },
  { name: 'Rotational Motion', main: 'High', adv: 'High', lec: 14, subtopics: ['Moment of Inertia', 'Torque & Angular Acceleration', 'Rolling Without Slipping', 'Angular Momentum Conservation', 'Instantaneous Axis of Rotation'] },
  { name: 'Oscillation', scope: 'Partial', main: 'Medium', adv: 'Medium', lec: 8, subtopics: ['SHM Kinematics & Energy', 'Spring-Block Combinations', 'Simple & Physical Pendulum', 'Damped Oscillations'] },
  { name: 'Ray Optics', main: 'High', adv: 'High', lec: 12, subtopics: ['Reflection at Plane & Spherical Mirrors', 'Refraction & TIR', 'Prism & Dispersion', 'Thin Lenses & Combinations', 'Optical Instruments'] },
  { name: 'Dual Nature', main: 'High', adv: 'Medium', lec: 6, subtopics: ['Photoelectric Effect', 'Einstein Equation', 'de Broglie Wavelength', 'Radiation Pressure'] },
  { name: 'Atoms', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Bohr Atomic Model', 'Hydrogen Spectrum', 'X-Rays (Continuous & Characteristic)'] },
  { name: 'Nuclei', scope: 'Partial', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Binding Energy & Mass Defect', 'Radioactive Decay Law', 'Nuclear Fission & Fusion'] },
  { name: 'Thermal Properties of Matter', main: 'Medium', adv: 'Medium', lec: 7, subtopics: ['Thermal Expansion', 'Calorimetry', 'Conduction & Thermal Resistance', 'Radiation & Newton Cooling'] },
  { name: 'Kinetic Theory', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Ideal Gas Equation', 'RMS, Average & Most Probable Speeds', 'Degrees of Freedom & Equipartition'] },
  { name: 'Thermodynamics', main: 'High', adv: 'High', lec: 9, subtopics: ['First Law of Thermodynamics', 'Isobaric, Isochoric, Isothermal, Adiabatic Processes', 'Polytropic Processes', 'Carnot Cycle & Efficiency'] },
  { name: 'Mechanical Properties of Solids', main: 'Medium', adv: 'Low', lec: 4, subtopics: ['Stress-Strain Curve', 'Young, Bulk & Shear Moduli', 'Elastic Potential Energy'] },
  { name: 'Mechanical Properties of Liquid', main: 'Medium', adv: 'High', lec: 9, subtopics: ['Hydrostatic Pressure & Buoyancy', 'Equation of Continuity & Bernoulli Theorem', 'Surface Tension & Capillarity', 'Viscosity & Stokes Law'] },
  { name: 'Electric Charges, Field and Potential', main: 'High', adv: 'High', lec: 12, subtopics: ['Coulomb Law & Superposition', 'Electric Field Lines & Dipole', 'Gauss Law Applications', 'Conductors in Electrostatic Equilibrium'] },
  { name: 'Gravitation', main: 'High', adv: 'Low', lec: 6, subtopics: ['Gravitational Field & Potential', 'Variation of g', 'Satellites & Escape Velocity', 'Kepler Laws'] },
  { name: 'Current Electricity', main: 'High', adv: 'High', lec: 10, subtopics: ['Drift Velocity & Ohm Law', 'Kirchhoff Laws & Circuit Symmetry', 'RC Circuits', 'Wheatstone Bridge, Meter Bridge & Potentiometer'] },
  { name: 'Electrostatic Potential and Capacitance', main: 'High', adv: 'High', lec: 9, subtopics: ['Potential & Equipotential Surfaces', 'Parallel Plate, Spherical & Cylindrical Capacitors', 'Dielectrics & Energy Stored', 'Capacitor Circuits'] },
  { name: 'Moving Charge and Magnetism', main: 'High', adv: 'High', lec: 10, subtopics: ['Biot-Savart Law', 'Ampere Circuital Law', 'Lorentz Force & Motion of Charged Particle', 'Force & Torque on Current Loops'] },
  { name: 'Magnetism and Matter', main: 'Low', adv: 'Low', lec: 4, subtopics: ['Bar Magnet & Magnetic Dipole', 'Dia, Para & Ferromagnetism', 'Magnetic Hysteresis'] },
  { name: 'Electromagnetic Induction', main: 'High', adv: 'High', lec: 9, subtopics: ['Faraday & Lenz Laws', 'Motional EMF', 'Self & Mutual Inductance', 'LR Circuits & Induced Electric Field'] },
  { name: 'Alternating Current', main: 'High', adv: 'Medium', lec: 6, subtopics: ['RMS & Peak Values', 'LCR Series Circuit & Resonance', 'Power Factor & Choke Coil', 'Transformers'] },
  { name: 'Waves, Electromagnetic Waves, Wave Optics', main: 'High', adv: 'High', lec: 14, subtopics: ['String & Sound Waves', 'Standing Waves & Organ Pipes', 'Doppler Effect', 'EM Waves & Maxwell Equations', 'YDSE, Thin Film Interference, Diffraction & Polarization'] },
  { name: 'Semiconductor', scope: 'Main Only', main: 'High', adv: 'Low', lec: 6, subtopics: ['p-n Junction Diode & Rectifiers', 'Zener Diode Voltage Regulator', 'Logic Gates & Truth Tables'] },
];

const RAW_MATHS: RawChapter[] = [
  { name: 'Basic Mathematics', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Wavy Curve Method', 'Logarithms & Properties', 'Modulus & Inequalities'] },
  { name: 'Quadratic Equation', main: 'Medium', adv: 'Medium', lec: 8, subtopics: ['Nature of Roots', 'Common Roots', 'Location of Roots', 'Symmetric Functions of Roots'] },
  { name: 'Sequence and Series', main: 'High', adv: 'Medium', lec: 8, subtopics: ['AP, GP & HP', 'AGP & Telescoping Series', 'AM-GM-HM Inequality'] },
  { name: 'Trigonometric Function', main: 'Medium', adv: 'Medium', lec: 7, subtopics: ['Compound & Multiple Angles', 'Transformation Formulae', 'Conditional Identities & Range'] },
  { name: 'Trigonometric Equation', main: 'Low', adv: 'Medium', lec: 5, subtopics: ['Principal & General Solutions', 'Trigonometric Inequalities'] },
  { name: 'Permutations and Combinations', main: 'High', adv: 'High', lec: 10, subtopics: ['Fundamental Counting Principle', 'Circular Permutations', 'Distribution of Identical & Distinct Objects', 'Multinomial & Derangements'] },
  { name: 'Binomial Theorem', main: 'High', adv: 'Medium', lec: 7, subtopics: ['General & Middle Term', 'Binomial Coefficient Series', 'Multinomial Expansion', 'Remainder Problems'] },
  { name: 'Straight Lines', main: 'Medium', adv: 'Medium', lec: 8, subtopics: ['Forms of Straight Line', 'Centres of Triangle', 'Family of Lines', 'Angle Bisectors & Pair of Lines'] },
  { name: 'Circles', main: 'Medium', adv: 'High', lec: 9, subtopics: ['Standard Equations', 'Tangents & Normals', 'Chord of Contact & Director Circle', 'Radical Axis & Orthogonal Circles'] },
  { name: 'Conic Sections: Parabola', main: 'Medium', adv: 'High', lec: 8, subtopics: ['Standard Parabola & Focal Chords', 'Tangents & Normals', 'Co-normal Points', 'Reflection Property'] },
  { name: 'Conic Sections: Ellipse', main: 'Medium', adv: 'High', lec: 7, subtopics: ['Eccentricity & Auxiliary Circle', 'Tangents & Normals', 'Director Circle & Properties'] },
  { name: 'Conic Sections: Hyperbola', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Standard & Conjugate Hyperbola', 'Asymptotes', 'Rectangular Hyperbola xy = c^2'] },
  { name: 'Matrices', main: 'High', adv: 'High', lec: 7, subtopics: ['Algebra & Types of Matrices', 'Adjoint & Inverse', 'Cayley-Hamilton Theorem', 'System of Linear Equations'] },
  { name: 'Determinants', main: 'High', adv: 'High', lec: 6, subtopics: ['Properties of Determinants', 'Cramer Rule', 'Differentiation of Determinants'] },
  { name: 'Sets', main: 'Low', adv: 'Low', lec: 4, subtopics: ['Venn Diagrams', 'Set Operations', 'Inclusion-Exclusion Principle'] },
  { name: 'Relations and Functions', main: 'High', adv: 'High', lec: 13, subtopics: ['Equivalence Relations', 'Domain & Range', 'Injective, Surjective & Bijective Functions', 'Composite, Inverse & Functional Equations'] },
  { name: 'Inverse Trigonometric Functions', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Principal Value Branches', 'ITF Graphs & Identities', 'Sum of ITF Series'] },
  { name: 'Complex Numbers', main: 'Medium', adv: 'High', lec: 9, subtopics: ['Argand Plane & Polar Form', 'De Moivre Theorem & Roots of Unity', 'Rotation Theorem (Coni)', 'Geometry of Complex Numbers'] },
  { name: 'Vectors', main: 'High', adv: 'High', lec: 7, subtopics: ['Dot & Cross Products', 'Scalar & Vector Triple Products', 'Vector Equations & 3D Geometry Links'] },
  { name: '3D Geometry', main: 'High', adv: 'High', lec: 8, subtopics: ['Direction Cosines & Ratios', 'Lines in 3D & Skew Lines Distance', 'Planes & Family of Planes', 'Line-Plane Intersection'] },
  { name: 'Probability', main: 'High', adv: 'High', lec: 8, subtopics: ['Conditional Probability & Independence', 'Total Probability & Bayes Theorem', 'Random Variables & Binomial Distribution'] },
  { name: 'Statistics', scope: 'Main Only', main: 'High', adv: 'Low', lec: 3, subtopics: ['Mean, Median & Mode', 'Variance & Standard Deviation', 'Combined Variance'] },
  { name: 'Limits, Continuity & Differentiability', main: 'High', adv: 'High', lec: 9, subtopics: ['Indeterminate Forms & L-Hopital', 'Standard Series Expansions', 'Continuity & Discontinuity Types', 'Differentiability & Functional Equations'] },
  { name: 'Application of Derivatives', main: 'High', adv: 'High', lec: 9, subtopics: ['Tangent & Normal', 'Monotonicity & Inequalities', 'Local & Global Maxima/Minima', 'Rolle & Lagrange Mean Value Theorems'] },
  { name: 'Indefinite Integrals', main: 'Low', adv: 'Medium', lec: 8, subtopics: ['Substitution & By Parts', 'Partial Fractions', 'Trigonometric & Irrational Integrals'] },
  { name: 'Definite Integrals', main: 'High', adv: 'High', lec: 8, subtopics: ['King & Queen Properties', 'Leibniz Rule', 'Limit of a Sum', 'Walli & Reduction Formulae'] },
  { name: 'Area Under Curves', main: 'High', adv: 'Medium', lec: 5, subtopics: ['Curve Sketching', 'Area Between Two Curves', 'Symmetry Shortcuts'] },
  { name: 'Differential Equations', main: 'High', adv: 'High', lec: 7, subtopics: ['Variable Separable & Homogeneous', 'Linear & Bernoulli DE', 'Exact Differentials & Orthogonal Trajectories'] },
  { name: 'Method of Differentiation', main: 'Medium', adv: 'Medium', lec: 5, subtopics: ['Chain & Implicit Differentiation', 'Logarithmic & Parametric Differentiation', 'Higher Order Derivatives'] },
  { name: 'Solution of Triangles', scope: 'Adv Only', main: 'Low', adv: 'Medium', lec: 5, subtopics: ['Sine & Cosine Rules', 'Half-Angle Formulae', 'Circumradius, Inradius & Exradii'] },
];

const RAW_PC: RawChapter[] = [
  { name: 'Mole Concept', main: 'High', adv: 'High', lec: 8, subtopics: ['Stoichiometry & Limiting Reagent', 'Concentration Terms (M, m, N, X)', 'Eudiometry & POAC'] },
  { name: 'Atomic Structure', main: 'High', adv: 'High', lec: 9, subtopics: ['Bohr Model & Spectrum', 'Quantum Numbers & Orbitals', 'Schrodinger Wave Function & Radial Nodes'] },
  { name: 'Chemical Thermodynamics', main: 'High', adv: 'High', lec: 10, subtopics: ['First Law & Enthalpy', 'Thermochemistry & Hess Law', 'Entropy & Second Law', 'Gibbs Free Energy & Spontaneity'] },
  { name: 'Solutions', main: 'High', adv: 'Medium', lec: 7, subtopics: ['Raoult Law & Ideal/Non-Ideal Solutions', 'Colligative Properties', 'van t Hoff Factor & Abnormal Molar Mass'] },
  { name: 'Chemical Equilibrium', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Kp, Kc & Degree of Dissociation', 'Reaction Quotient', 'Le Chatelier Principle'] },
  { name: 'Ionic Equilibrium', main: 'Medium', adv: 'High', lec: 7, subtopics: ['pH of Weak Acids, Bases & Mixtures', 'Salt Hydrolysis', 'Buffer Solutions & Titration Curves', 'Solubility Product (Ksp)'] },
  { name: 'Redox Reactions', main: 'Medium', adv: 'Medium', lec: 6, subtopics: ['Oxidation Number & Balancing', 'Equivalent Concept & n-Factor', 'Redox Titrations (KMnO4, K2Cr2O7, Iodometry)'] },
  { name: 'Electrochemistry', main: 'High', adv: 'High', lec: 9, subtopics: ['Galvanic Cells & Nernst Equation', 'Electrochemical Series & Delta G', 'Conductance & Kohlrausch Law', 'Electrolysis & Faraday Laws'] },
  { name: 'Chemical Kinetics', main: 'High', adv: 'High', lec: 9, subtopics: ['Order & Molecularity', 'Zero & First Order Kinetics', 'Parallel, Sequential & Reversible Reactions', 'Arrhenius Equation & Activation Energy'] },
];

const RAW_IOC: RawChapter[] = [
  { name: 'Periodic Table', main: 'Medium', adv: 'Medium', lec: 11, subtopics: ['Quantum Classification', 'Atomic & Ionic Radii', 'Ionization Enthalpy & Electron Gain Enthalpy', 'Electronegativity & Oxide Nature'] },
  { name: 'Chemical Bonding', main: 'High', adv: 'High', lec: 21, subtopics: ['VSEPR & Hybridization', 'Molecular Orbital Theory (MOT)', 'Dipole Moment & Fajan Rules', 'Hydrogen Bonding & Back Bonding', 'Silicates & Bridge Bonding'] },
  { name: 'p-Block Elements', scope: 'Partial', main: 'High', adv: 'High', lec: 12, subtopics: ['Group 13 & 14 (Borax, Diborane, Silicones)', 'Group 15 & 16 (Oxyacids of N, P, S)', 'Group 17 & 18 (Interhalogens & Xenon Compounds)'] },
  { name: 'd- and f-Block Elements', main: 'High', adv: 'Medium', lec: 8, subtopics: ['Transition Metal Trends', 'KMnO4 & K2Cr2O7 Reactions', 'Lanthanoid Contraction & Actinoids'] },
  { name: 'Coordination Compounds', main: 'High', adv: 'High', lec: 15, subtopics: ['Werner Theory & IUPAC Nomenclature', 'Isomerism (Structural & Stereoisomerism)', 'VBT & Crystal Field Theory (CFT)', 'Metal Carbonyls & Synergic Bonding'] },
  { name: 'Salt Analysis', main: 'Medium', adv: 'High', lec: 8, subtopics: ['Dry Tests & Flame Tests', 'Anion Group Identification', 'Cation Group I–VI Separation & Confirmatory Tests'] },
  { name: 's-Block Elements', scope: 'Adv Only', main: 'Low', adv: 'Medium', lec: 6, subtopics: ['Alkali Metals & Liquid Ammonia Solutions', 'Alkaline Earth Metals & Thermal Stability', 'Solvay Process & Important Compounds'] },
];

const RAW_OC: RawChapter[] = [
  { name: 'Nomenclature', main: 'Low', adv: 'Low', lec: 12, subtopics: ['IUPAC Priority Order', 'Bicyclo & Spiro Compounds', 'Polyfunctional & Aromatic Naming'] },
  { name: 'GOC', main: 'High', adv: 'High', lec: 15, subtopics: ['Inductive, Resonance & Hyperconjugation', 'Aromaticity & Anti-Aromaticity', 'Reaction Intermediates (Carbocation, Carbanion, Free Radical)', 'Acidic & Basic Strength'] },
  { name: 'Isomerism', main: 'Medium', adv: 'High', lec: 15, subtopics: ['Structural & Tautomerism', 'Geometrical (E/Z) Isomerism', 'Optical Activity, R/S, Meso & Racemic Mixtures', 'Conformational Analysis (Ethane, Butane, Cyclohexane)'] },
  { name: 'Hydrocarbon', main: 'High', adv: 'High', lec: 14, subtopics: ['Alkanes (Free Radical Halogenation)', 'Alkenes (Electrophilic Addition & Ozonolysis)', 'Alkynes', 'Aromatic Electrophilic Substitution (EAS)'] },
  { name: 'Haloalkanes and Haloarenes', main: 'Medium', adv: 'High', lec: 8, subtopics: ['SN1, SN2, SNi & NGP Mechanisms', 'E1, E2 & E1cb Elimination', 'Aryl Halides & SNAr / Benzyne'] },
  { name: 'Alcohol Phenol Ether', main: 'High', adv: 'High', lec: 10, subtopics: ['Grignard & Reduction Syntheses', 'Pinacol-Pinacolone & Dehydration', 'Phenol Reactions (Reimer-Tiemann, Kolbe)', 'Ether Cleavage & Epoxides'] },
  { name: 'Aldehyde, Ketone and Carboxylic Acid', main: 'High', adv: 'High', lec: 12, subtopics: ['Nucleophilic Addition', 'Aldol, Cannizzaro, Perkin & Claisen Condensations', 'Carboxylic Acids & Derivatives', 'Distinction Tests (Tollens, Fehling, Iodoform)'] },
  { name: 'Amines', main: 'High', adv: 'Medium', lec: 8, subtopics: ['Gabriel Phthalimide & Hofmann Bromamide', 'Carbylamine & Hinsberg Tests', 'Diazonium Salts & Azo Coupling'] },
  { name: 'Biomolecules', main: 'High', adv: 'Medium', lec: 7, subtopics: ['Carbohydrates (Glucose, Fructose, Disaccharides)', 'Amino Acids, Isoelectric Point & Peptides', 'Nucleic Acids & Vitamins'] },
];

function buildChapters(subject: SubjectKey, prefix: string, raw: RawChapter[]): SyllabusChapterDef[] {
  return raw.map((item, idx) => ({
    id: `${prefix}_${String(idx + 1).padStart(2, '0')}`,
    order: idx + 1,
    subject,
    name: item.name,
    scope: item.scope ?? 'Both',
    mainPriority: item.main,
    advPriority: item.adv,
    totalLectures: item.lec,
    dppTarget: Math.max(4, Math.round(item.lec * 0.8)),
    mainPyqTarget: item.scope === 'Adv Only' ? 0 : item.main === 'High' ? 60 : item.main === 'Medium' ? 40 : 25,
    advPyqTarget: item.scope === 'Main Only' ? 0 : item.adv === 'High' ? 45 : item.adv === 'Medium' ? 30 : 15,
    defaultSubtopics: item.subtopics,
  }));
}

export const SYLLABUS_86: SyllabusChapterDef[] = [
  ...buildChapters('Physics', 'phy', RAW_PHYSICS),
  ...buildChapters('Maths', 'math', RAW_MATHS),
  ...buildChapters('PC', 'pc', RAW_PC),
  ...buildChapters('IOC', 'ioc', RAW_IOC),
  ...buildChapters('OC', 'oc', RAW_OC),
];

export const SUBJECT_META: Record<
  SubjectKey,
  {
    code: string;
    label: string;
    shortLabel: string;
    color: string;
    badgeClass: string;
    imageUrl: string;
  }
> = {
  Physics: {
    code: 'PHY',
    label: 'Physics',
    shortLabel: 'Physics',
    color: '#2563eb',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
    imageUrl: '/src/assets/images/subject_physics_1796930832168.jpg',
  },
  Maths: {
    code: 'MATH',
    label: 'Mathematics',
    shortLabel: 'Maths',
    color: '#6366f1',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900',
    imageUrl: '/src/assets/images/subject_maths_1796930792540.jpg',
  },
  IOC: {
    code: 'I.CHEM',
    label: 'Inorganic Chemistry',
    shortLabel: 'IOC',
    color: '#0284c7',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900',
    imageUrl: '/src/assets/images/subject_inorganic_1796930790156.jpg',
  },
  OC: {
    code: 'O.CHEM',
    label: 'Organic Chemistry',
    shortLabel: 'OC',
    color: '#d97706',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
    imageUrl: '/src/assets/images/subject_organic_1796930791915.jpg',
  },
  PC: {
    code: 'P.CHEM',
    label: 'Physical Chemistry',
    shortLabel: 'PC',
    color: '#0d9488',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900',
    imageUrl: '/src/assets/images/subject_physical_1796930848788.jpg',
  },
};

export const HERO_BANNER_URL = '/src/assets/images/hero_iit_campus_1796930790937.jpg';

export const ADV_PYQ_YEARS: number[] = Array.from({ length: 48 }, (_, i) => 2026 - i); // 2026 down to 1979
export const MAIN_PYQ_YEARS: number[] = Array.from({ length: 11 }, (_, i) => 2026 - i); // 2026 down to 2016
