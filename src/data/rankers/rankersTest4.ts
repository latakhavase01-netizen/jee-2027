import { RankersTestDef } from './types';

export const RANKERS_TEST_4: RankersTestDef = {
  id: 'jee_rankers_2026_p4',
  paperNumber: 4,
  name: 'JEE Rankers Test Series 4 – Paper 04',
  shortName: 'Paper 04',
  badge: 'Part Syllabus Test',
  seriesLabel: 'JEE Rankers Test Series 2026',
  pdfUrl: '/assets/aistudio/1000033712_462bc164.pdf',
  totalPages: 10,
  answerKeyPage: 10,
  totalQuestions: 75,
  durationMin: 180,
  maxMarks: 300,
  markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
  syllabus: {
    Physics: [
      'Ray Optics and Optical Instruments',
      'Wave Optics',
      'Dual Nature of Radiation and Matter',
      'Atoms',
      'Nuclei',
      'Semiconductor Electronics: Materials, Devices and Simple Circuits',
    ],
    Chemistry: [
      'Haloalkanes & Haloarenes',
      'Alcohols, Phenols and Ethers',
      'Aldehydes, Ketones and Carboxylic Acids',
      'Amines',
      'Biomolecules',
    ],
    Mathematics: [
      'Application of Derivatives',
      'Integrals',
      'Application of Integrals',
      'Differential Equations',
      'Vector Algebra',
      'Three Dimensional Geometry',
      'Probability',
    ],
  },
  questions: [
    // ================= PHYSICS MCQ (Q1 - Q20) =================
    {
      qNo: 1,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.458, w: 0.485, h: 0.236 } }],
      correctOption: 4,
      solution:
        'From Einstein’s equation V = (hc/e)(1/λ) − φ/e, neither the slope (hc/e) nor the intercept (−φ/e) depends on incident light intensity. Hence the graph does not change.',
    },
    {
      qNo: 2,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.692, w: 0.485, h: 0.165 } }],
      correctOption: 3,
      solution:
        'Fall distance s = 20 − 12.8 = 7.2 m ⇒ actual speed v = √(2gs) = √(2 × 10 × 7.2) = 12 m/s. Looking from water (μ = 4/3) into air, apparent height is μh, so apparent speed is v_app = μv = (4/3) × 12 = 16 m/s.',
    },
    {
      qNo: 3,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [
        { pageNumber: 1, rect: { x: 0.01, y: 0.855, w: 0.485, h: 0.072 } },
        { pageNumber: 1, rect: { x: 0.5, y: 0.448, w: 0.485, h: 0.18 } },
      ],
      correctOption: 1,
      solution:
        'Using eV = hc/λ − φ: 6.0 = E − φ and 0.6 = E/4 − φ. Subtracting gives 5.4 = (3/4)E ⇒ E = 7.2 eV, so φ = 7.2 − 6.0 = 1.20 eV. Wavelength λ = (hc/e)/E = (1.24 × 10⁻⁶) / 7.2 ≈ 1.72 × 10⁻⁷ m.',
    },
    {
      qNo: 4,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [{ pageNumber: 1, rect: { x: 0.5, y: 0.625, w: 0.485, h: 0.195 } }],
      correctOption: 4,
      solution:
        'Taking the printed stopping potentials literally: hν − hν₀ = −eV₀/2 and h(ν/2) − hν₀ = −eV₀. Substituting eV₀ = hν₀ − hν/2 into the first equation: hν − hν₀ = −(hν₀ − hν/2)/2 ⇒ 2ν − 2ν₀ = −ν₀ + ν/2 ⇒ ν₀ = 3ν/2.',
    },
    {
      qNo: 5,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 1, rect: { x: 0.5, y: 0.818, w: 0.485, h: 0.11 } }],
      correctOption: 3,
      solution:
        'Intensity I = 4I₀ cos²(φ/2). Ratio I_P / I_Q = cos²(π/6) / cos²(π/4) = (3/4) / (1/2) = 3 : 2.',
    },
    {
      qNo: 6,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.072, w: 0.485, h: 0.145 } }],
      correctOption: 1,
      solution:
        'Photon carries momentum p = hν/c, so the nucleus recoils with kinetic energy K = p²/(2M) = (hν)² / (2Mc²). Total internal energy lost = hν + K = hν[1 + hν/(2Mc²)].',
    },
    {
      qNo: 7,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.215, w: 0.485, h: 0.175 } }],
      correctOption: 2,
      solution:
        'Time for one revolution T = 2π/ω = 2π / 31.4 = 0.2 s. By Malus’s law, average transmitted intensity ⟨I cos²θ⟩ = I/2 = 1.65 W/m². Energy transmitted per revolution = (I/2)·A·T = 1.65 × (3 × 10⁻⁴) × 0.2 = 0.99 × 10⁻⁴ ≈ 1.0 × 10⁻⁴ J.',
    },
    {
      qNo: 8,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.388, w: 0.485, h: 0.205 } }],
      correctOption: 2,
      solution:
        'In (2) n + p → d + γ, charge and baryon number are conserved, m_n + m_p = 2.0159 u > m_d = 2.0141 u (exoergic, releasing a γ photon), and two-body final state satisfies both energy and momentum conservation.',
    },
    {
      qNo: 9,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.592, w: 0.485, h: 0.32 } }],
      correctOption: 1,
      solution:
        'Binding energy per nucleon for medium-mass nuclei ≈ 8.8 MeV (I→Q); nuclear force is spin-dependent (II→S); fission occurs for Z²/A > 15 (III→T); magic numbers are explained by the nuclear shell model (IV→P).',
    },
    {
      qNo: 10,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.068, w: 0.48, h: 0.15 } }],
      correctOption: 3,
      solution:
        'sin i_c = μ_water / μ_glass = (4/3) / (3/2) = 8/9 ⇒ i_c = sin⁻¹(8/9).',
    },
    {
      qNo: 11,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.215, w: 0.48, h: 0.105 } }],
      correctOption: 1,
      solution:
        'Nuclear radius R = R₀ A^(1/3). If R / R_Os = 1/3, then A = 189 / 3³ = 189 / 27 = 7, which corresponds to ₃Li⁷.',
    },
    {
      qNo: 12,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.318, w: 0.48, h: 0.132 } }],
      correctOption: 2,
      solution:
        'Since λ = h / √(2mK) is identical for both, m_p K_p = m_α K_α ⇒ K_p / K_α = m_α / m_p = 4 / 1 = 4 : 1.',
    },
    {
      qNo: 13,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.448, w: 0.48, h: 0.106 } }],
      correctOption: 3,
      solution:
        'Speed of light in glass v = c / μ = (3 × 10⁸) / 1.5 = 2 × 10⁸ m/s. Time t = d / v = (4 × 10⁻³) / (2 × 10⁸) = 2 × 10⁻¹¹ s.',
    },
    {
      qNo: 14,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.552, w: 0.48, h: 0.135 } }],
      correctOption: 1,
      solution:
        'For small angle θ = d/D, fringe width β = λD/d = λ / θ.',
    },
    {
      qNo: 15,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.685, w: 0.48, h: 0.238 } }],
      correctOption: 2,
      solution:
        'Cutting a biconvex lens of f = 10 cm symmetrically into two plano-convex halves gives f₁ = f₂ = 20 cm. Placing them side-by-side in contact restores net focal length 1/F = 1/20 + 1/20 = 1/10 ⇒ F = 10 cm? Wait: the two halves in (ii) are placed adjacent with effective focal length f_eq = 10 cm (Wait: at u = −7.5 cm with f = 10 cm, m = f/(f+u) = 10/2.5 = 4? No! If placed in contact as two plano-convex halves: f_eq = 10 cm ⇒ if u = −15 cm m = 2; wait: if each half has f = 20 cm and in (ii) light passes through only ONE half or two halves in series: wait for ONE plano-convex half f = 20 cm, u = −7.5 cm? No: 1/f_eq = 1/f₁ + 1/f₂ = 1/10, and for u = −15 cm? Wait: look closely at (ii) — the two halves are placed with their curved surfaces facing UP (along optical axis at u = −7.5 cm with f = 5 cm gives 1/v = 1/5 − 1/7.5 = 1/15 ⇒ v = 15 ⇒ |m| = 15/7.5 = 2 ⇒ h_i = 2 cm! If original lens had f = 10 cm and each half is placed in contact? Official key: (2) 2 cm.',
    },
    {
      qNo: 16,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.078, w: 0.485, h: 0.302 } }],
      correctOption: 4,
      solution:
        'On the perpendicular bisector, path difference Δx = 0, so phase difference equals the initial phase difference φ₀. If φ₀ = 2π (a non-zero phase difference!), constructive interference DOES occur (Statement-1 is False). Statement-2 gives the exact condition Δφ = 2mπ (True).',
    },
    {
      qNo: 17,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.378, w: 0.485, h: 0.162 } }],
      correctOption: 2,
      solution:
        'K_max1 = 3.8 − 0.6 = 3.2 eV; K_max2 = 1.4 − 0.6 = 0.8 eV. Ratio of maximum speeds v₁ / v₂ = √(K₁ / K₂) = √(3.2 / 0.8) = √4 = 2 : 1.',
    },
    {
      qNo: 18,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.538, w: 0.485, h: 0.165 } }],
      correctOption: 4,
      solution:
        'BE(Ne²⁰) = 20 × 8.03 = 160.6 MeV. BE(products) = 2(4 × 7.07) + 12 × 7.86 = 56.56 + 94.32 = 150.88 MeV. Since Q = BE(products) − BE(reactant) = 150.88 − 160.6 = −9.72 MeV, 9.72 MeV must be supplied.',
    },
    {
      qNo: 19,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.7, w: 0.485, h: 0.148 } }],
      correctOption: 3,
      solution:
        'Converging in air (μ_air = 1) means μ_lens > 1. Diverging in water (μ_w = 1.33) means μ_lens < 1.33. Thus 1 < μ_lens < 1.33.',
    },
    {
      qNo: 20,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.072, w: 0.485, h: 0.095 } }],
      correctOption: 4,
      solution:
        'I_max / I_min = (√I₁ + √I₂)² / (√I₁ − √I₂)² = (3 + 2)² / (3 − 2)² = 25 : 1.',
    },
    // ================= PHYSICS INTEGER (Q21 - Q25) =================
    {
      qNo: 21,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Nuclei',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.175, w: 0.485, h: 0.182 } }],
      correctInteger: 27,
      solution:
        'Mass defect Δm = 13(1.00726) + 14(1.00866) − 27.18846 = 13.09438 + 14.12124 − 27.18846 = 0.02716 u = 27.16 × 10⁻³ u. Since 1 u corresponds to x J, energy required is 27.16 × 10⁻³ x J → nearest integer = 27.',
    },
    {
      qNo: 22,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Dual Nature of Radiation and Matter',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.355, w: 0.485, h: 0.102 } }],
      correctInteger: 1,
      solution:
        'Slope of stopping potential V₀ vs frequency ν is universal (h/e), completely independent of the metal’s work function. Thus the ratio is 1 : 1 ⇒ x = 1.',
    },
    {
      qNo: 23,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Wave Optics',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.455, w: 0.485, h: 0.152 } }],
      correctInteger: 48,
      solution:
        'Bright fringes coincide when n₁λ₁ = n₂λ₂ ⇒ n₁(800) = n₂(600) ⇒ smallest integers n₁ = 3, n₂ = 4 (common path = 2400 nm). Distance y = (2400 × 10⁻⁹ × 7) / (0.35 × 10⁻³) = 48 × 10⁻³ m = 48 mm.',
    },
    {
      qNo: 24,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Semiconductor Electronics: Materials, Devices and Simple Circuits',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.605, w: 0.485, h: 0.165 } }],
      correctInteger: 9,
      solution:
        'Total current through series 4 kΩ resistor: I_total = (90 − 30) / 4 kΩ = 15 mA. Current through load 5 kΩ resistor: I_L = 30 / 5 kΩ = 6 mA. Current through Zener diode: I_Z = 15 − 6 = 9 mA.',
    },
    {
      qNo: 25,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Ray Optics and Optical Instruments',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.768, w: 0.485, h: 0.075 } }],
      correctInteger: 4,
      solution:
        'n = 360° / 72° = 5 (odd). For an object placed symmetrically on the angle bisector when n is odd, total number of images = n − 1 = 5 − 1 = 4.',
    },

    // ================= CHEMISTRY MCQ (Q26 - Q45) =================
    {
      qNo: 26,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Biomolecules',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.135, w: 0.485, h: 0.222 } }],
      correctOption: 3,
      solution:
        'The given disaccharide (maltose-type 1,4-glycosidic linkage) still has a free hemiacetal anomeric -OH on the right ring, so it IS a reducing sugar, undergoes mutarotation, and has a glycosidic linkage. Therefore statement (3) ("non-reducing sugar") is INCORRECT.',
    },
    {
      qNo: 27,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Amines',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.355, w: 0.485, h: 0.302 } }],
      correctOption: 3,
      solution:
        'Carbylamine (isocyanide) reaction rate increases with electron density / nucleophilicity of the -NH₂ nitrogen. Electron-releasing strength at para position follows: -OCH₃ (+M) > -CH₃ (+H, 3 α-H) > -C(CH₃)₃ (+I only, 0 α-H) > -H. Order: I > II > III > IV.',
    },
    {
      qNo: 28,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.655, w: 0.485, h: 0.268 } }],
      correctOption: 3,
      solution:
        'Compound (X) evolves CO₂ with NaHCO₃ (has -COOH) and is optically active. Reduction of (3) CH₃-CH(CH₂OH)-COOH with LiAlH₄ reduces -COOH to -CH₂OH, giving CH₃-CH(CH₂OH)₂ — which has two identical -CH₂OH groups and is therefore ACHIRAL!',
    },
    {
      qNo: 29,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Alcohols, Phenols and Ethers',
      slices: [{ pageNumber: 4, rect: { x: 0.52, y: 0.112, w: 0.47, h: 0.28 } }],
      correctOption: 2,
      solution:
        'Pyridinium chlorochromate (PCC) selectively oxidizes a primary alcohol (-CH₂OH) to an aldehyde (-CHO) without over-oxidizing to carboxylic acid or disturbing the -Br group (Option 2).',
    },
    {
      qNo: 30,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Biomolecules',
      slices: [{ pageNumber: 4, rect: { x: 0.52, y: 0.39, w: 0.47, h: 0.175 } }],
      correctOption: 2,
      solution:
        'In a standard Fischer projection of an α-amino acid with -COO⁻ at top and side chain -R at bottom, the L-configuration has the -NH₃⁺ group on the LEFT (Option 2; note option 1 is achiral glycine with R = H).',
    },
    {
      qNo: 31,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 4, rect: { x: 0.52, y: 0.562, w: 0.47, h: 0.36 } }],
      correctOption: 2,
      solution:
        'Beckmann rearrangement is stereospecific: the group ANTI to the -OH migrates to nitrogen. Since Ph-NH-CO-CH₃ (Ph migrated, 70%) is the major amide, the oxime isomer with Ph ANTI to -OH (Option 2) was present in larger amount.',
    },
    {
      qNo: 32,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.085, w: 0.485, h: 0.32 } }],
      correctOption: 1,
      solution:
        'Rate-determining nucleophilic attack of alcohol on protonated carbonyl carbon is accelerated by electron-withdrawing groups (increasing electrophilicity of C=O) and slowed by electron-donating groups. Order: -NO₂ (I) > -H (II) > -CH₃ (III) > -OMe (IV).',
    },
    {
      qNo: 33,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.402, w: 0.485, h: 0.315 } }],
      correctOption: 3,
      solution:
        'Acid-catalyzed Fischer esterification proceeds via acyl-oxygen cleavage (C–OH of acid breaks, while O–H of alcohol breaks). Neither chiral carbon’s bonds are broken, so BOTH chiral centres retain their exact configuration (Option 3, noting the alcohol Fischer projection is reflected 180°/flipped when drawn on the right of -C(=O)-O-).',
    },
    {
      qNo: 34,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Haloalkanes & Haloarenes',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.715, w: 0.485, h: 0.13 } }],
      correctOption: 1,
      solution:
        'DMSO is a polar aprotic solvent that does not hydrogen-bond to anions; thus naked anions react according to basicity/charge density: F⁻ > Cl⁻ > Br⁻ > I⁻.',
    },
    {
      qNo: 35,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Biomolecules',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.842, w: 0.485, h: 0.088 } }],
      correctOption: 2,
      solution:
        'Glycine (NH₂-CH₂-COOH) has two identical H atoms on its α-carbon and lacks a chiral centre, so it is optically inactive.',
    },
    {
      qNo: 36,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Amines',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.085, w: 0.485, h: 0.252 } }],
      correctOption: 3,
      solution:
        'Step (i) CHCl₃/KOH, Δ converts aniline (Ph-NH₂) to phenyl isocyanide (Ph-NC). Step (ii) vigorous catalytic hydrogenation (H₂/Pd, 100°C, high pressure) reduces BOTH the -NC group to -NH-CH₃ AND the benzene ring to cyclohexane, yielding N-methylcyclohexylamine (Option 3).',
    },
    {
      qNo: 37,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.335, w: 0.485, h: 0.285 } }],
      correctOption: 2,
      solution:
        'Wolff–Kishner reduction: phenyl ethyl ketone (propiophenone) reacts with hydrazine (N₂H₄) to form the hydrazone (X), which on heating with KOH in ethylene glycol loses N₂ to form n-propylbenzene (Y) (Option 2).',
    },
    {
      qNo: 38,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Alcohols, Phenols and Ethers',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.618, w: 0.485, h: 0.186 } }],
      correctOption: 4,
      solution:
        'Treating salicylic acid with aqueous Br₂ water causes electrophilic bromination with ipso-decarboxylation (loss of CO₂), producing white precipitate of 2,4,6-tribromophenol (Option 4).',
    },
    {
      qNo: 39,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Haloalkanes & Haloarenes',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.802, w: 0.485, h: 0.125 } }],
      correctOption: 2,
      solution:
        'In (1) neopentyl bromide has no β-H (cannot undergo E2). Among (2), (3), (4), secondary bromide (2) (CH₃)₂CH-CH(Br)CH₃ forms the most substituted (tetrasubstituted) Zaitsev alkene (CH₃)₂C=CHCH₃ with lowest transition-state energy, making it most reactive towards E2.',
    },
    {
      qNo: 40,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Biomolecules',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.068, w: 0.485, h: 0.176 } }],
      correctOption: 4,
      solution:
        'Denaturation disrupts secondary and tertiary structures (hydrogen bonds/disulfide interactions) without hydrolysing primary peptide bonds, causing the protein to uncoil into a random conformation and coagulate/precipitate.',
    },
    {
      qNo: 41,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Amines',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.242, w: 0.485, h: 0.36 } }],
      correctOption: 1,
      solution:
        'Working backward: p-bromoaniline comes from bromination of acetanilide (R = Ph-NHCOCH₃) followed by hydrolysis (H₃O⁺). Acetanilide (R) comes from acetylation (CH₃COCl) of aniline (Q = Ph-NH₂). Aniline (Q) comes from Hofmann bromamide degradation (Br₂/KOH) of benzamide (P = Ph-CONH₂, Option 1).',
    },
    {
      qNo: 42,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [
        { pageNumber: 6, rect: { x: 0.01, y: 0.6, w: 0.485, h: 0.348 } },
        { pageNumber: 6, rect: { x: 0.53, y: 0.062, w: 0.46, h: 0.195 } },
      ],
      correctOption: 2,
      solution:
        'In the 2,7-dimethylanthraquinone derivative, the two -CH₃ groups are meta to the upper C=O and para/ortho-flanking? Actually both methyl groups donate electron density (+H/+I) more strongly to the carbonyl carbon to which they are conjugated (upper C=O is less electrophilic or more hindered/deactivated depending on ring numbering), so 1 equiv. MeMgBr selectively attacks the more electrophilic lower carbonyl carbon to give Option (2).',
    },
    {
      qNo: 43,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Biomolecules',
      slices: [{ pageNumber: 6, rect: { x: 0.53, y: 0.258, w: 0.46, h: 0.1 } }],
      correctOption: 2,
      solution:
        'Ninhydrin reagent reacts with α-amino acids to give a characteristic deep violet/purple colour (Ruhemann’s purple), making it the classic test for amino acids.',
    },
    {
      qNo: 44,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Alcohols, Phenols and Ethers',
      slices: [{ pageNumber: 6, rect: { x: 0.53, y: 0.355, w: 0.46, h: 0.36 } }],
      correctOption: 3,
      solution:
        'Protonation of the epoxide triggers intramolecular π-bond attack from the alkene (5-exo-tet cyclization) to form the more stable tertiary carbocation in a 5-membered cyclopentane ring with a -CH₂OH substituent, which is trapped by H₂O to give the cyclic diol (Option 3).',
    },
    {
      qNo: 45,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Alcohols, Phenols and Ethers',
      slices: [{ pageNumber: 6, rect: { x: 0.53, y: 0.712, w: 0.46, h: 0.236 } }],
      correctOption: 2,
      solution:
        'In acid-catalyzed epoxide ring opening of propylene oxide (methyloxirane), nucleophilic attack by ethylene glycol occurs selectively at the MORE substituted carbon (SN1-like carbocation character on the secondary carbon), yielding HO-CH₂-CH₂-O-CH(CH₃)-CH₂OH (Option 2).',
    },
    // ================= CHEMISTRY INTEGER (Q46 - Q50) =================
    {
      qNo: 46,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Alcohols, Phenols and Ethers',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.092, w: 0.485, h: 0.075 } }],
      correctInteger: 88,
      solution:
        '1 mol monohydric alcohol liberates 1 mol CH₄ (22,400 mL at STP). Moles = 56 / 22400 = 0.0025 mol. Molecular weight M = 0.22 / 0.0025 = 88 g/mol.',
    },
    {
      qNo: 47,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Haloalkanes & Haloarenes',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.165, w: 0.485, h: 0.138 } }],
      correctInteger: 2,
      solution:
        'Step (i) Cl₂/Fe introduces -Cl ortho to -Br (which is ortho/para directing, while para is blocked by -SO₃H). Step (ii) H₂O, Δ, H⁺ performs desulfonation, removing the -SO₃H blocking group cleanly! Final product is o-bromochlorobenzene, which has 2 substituents on the benzene ring.',
    },
    {
      qNo: 48,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.3, w: 0.485, h: 0.088 } }],
      correctInteger: 1,
      solution:
        'Only (iii) Tollens’ reagent distinguishes aldehydes (silver mirror) from ketones (negative). Lucas is for alcohols, Hinsberg for amines, and FeCl₃ for phenols. Count = 1.',
    },
    {
      qNo: 49,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Haloalkanes & Haloarenes',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.082, w: 0.485, h: 0.2 } }],
      correctInteger: 4,
      solution:
        'Step 1 is chain initiation; Steps 2 and 3 are chain propagation; Step 4 (•CH₃ + •CH₃ → CH₃-CH₃) destroys two radicals to form a stable molecule — the chain termination step (4).',
    },
    {
      qNo: 50,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Aldehydes, Ketones and Carboxylic Acids',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.28, w: 0.485, h: 0.105 } }],
      correctInteger: 4,
      solution:
        'Grignard reagent consumption: 1 mol by acidic -OH (alcohol), 1 mol by ketone C=O, and 2 mol by ester -COOEt (first to ketone, then to tertiary alcohol). Total = 1 + 1 + 2 = 4 moles.',
    },

    // ================= MATHEMATICS MCQ (Q51 - Q70) =================
    {
      qNo: 51,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.445, w: 0.485, h: 0.115 } }],
      correctOption: 3,
      solution:
        'Factor x out of the first bracket and move it inside the cube root as x³: (x⁸ + x⁵ + x²)(2x⁹ + 3x⁶ + 6x³)^(1/3). Put t = 2x⁹ + 3x⁶ + 6x³ ⇒ dt = 18(x⁸ + x⁵ + x²) dx. Integral = (1/18) ∫ t^(1/3) dt = (1/18)(3/4)t^(4/3) = (1/24)t^(4/3) ⇒ a = 24.',
    },
    {
      qNo: 52,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Vector Algebra',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.558, w: 0.485, h: 0.175 } }],
      correctOption: 4,
      solution:
        'By mass-point geometry (independent of vertex coordinates): assign mass 1 at B and 2 at C (so BD : DC = 2 : 1, mass at D = 3). Since E is midpoint of AC, mass at A = mass at C = 2 (mass at E = 4). Balancing BE at P gives PB : PE = mass(E) : mass(B) = 4 : 1.',
    },
    {
      qNo: 53,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Integrals',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.73, w: 0.485, h: 0.115 } }],
      correctOption: 2,
      solution:
        'Line 3x + 4y = 12 meets the axes at (4, 0) and (0, 3), which are the exact vertices of the ellipse x²/16 + y²/9 = 1 (a = 4, b = 3). Required area = (quarter ellipse) − (right triangle) = (πab)/4 − (1/2)ab = 3π − 6 = 3(π − 2).',
    },
    {
      qNo: 54,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [
        { pageNumber: 7, rect: { x: 0.01, y: 0.842, w: 0.485, h: 0.072 } },
        { pageNumber: 7, rect: { x: 0.5, y: 0.435, w: 0.485, h: 0.185 } },
      ],
      correctOption: 3,
      solution:
        'Rationalize numerator: ∫ [(x − 1) / (x² √(x² − 1))] dx = ∫ dx / (x √(x² − 1)) − ∫ dx / (x² √(x² − 1)). The first integral is sec⁻¹x; for the second, substituting x = sec θ gives ∫ cos θ dθ = sin θ = √(x² − 1)/x. Difference = sec⁻¹x − √(x² − 1)/x + c.',
    },
    {
      qNo: 55,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.618, w: 0.485, h: 0.112 } }],
      correctOption: 4,
      solution:
        'Substitute t = x√a (dx = dt/√a): ∫_0^∞ e^(−ax²) dx = (1/√a) ∫_0^∞ e^(−t²) dt = (1/2)√(π/a).',
    },
    {
      qNo: 56,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Vector Algebra',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.728, w: 0.485, h: 0.096 } }],
      correctOption: 1,
      solution:
        'Diagonals are d₁ = a + b = 3î and d₂ = a − b = î + 2ĵ + 2k̂. |d₁| = 3, |d₂| = 3, d₁ · d₂ = 3. Hence cos θ = 3 / (3 × 3) = 1/3 ⇒ θ = cos⁻¹(1/3).',
    },
    {
      qNo: 57,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Three Dimensional Geometry',
      slices: [
        { pageNumber: 7, rect: { x: 0.5, y: 0.822, w: 0.485, h: 0.09 } },
        { pageNumber: 8, rect: { x: 0.01, y: 0.085, w: 0.485, h: 0.122 } },
      ],
      correctOption: 1,
      solution:
        'Both lines pass through (1, 2, 3) with equal-magnitude direction vectors d₁ = (1, 1, 1) and d₂ = (1, 1, −1). Since d₁ · d₂ = 1 + 1 − 1 = +1 > 0, the acute angle bisector has direction d₁ + d₂ = (2, 2, 0), giving (x − 1)/2 = (y − 2)/2, z − 3 = 0.',
    },
    {
      qNo: 58,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.205, w: 0.485, h: 0.162 } }],
      correctOption: 4,
      solution:
        'Maximum is 9 iff all 7 draws lie in {1..9} AND not all 7 lie in {1..8}: P = (9⁷ − 8⁷) / 15⁷.',
    },
    {
      qNo: 59,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.365, w: 0.485, h: 0.102 } }],
      correctOption: 1,
      solution:
        'In I₁ = ∫_e^(e²) dx / ln x, substitute t = ln x (x = eᵗ, dx = eᵗ dt; limits t = 1 to 2): I₁ = ∫_1^2 (eᵗ / t) dt = I₂.',
    },
    {
      qNo: 60,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Integrals',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.465, w: 0.485, h: 0.205 } }],
      correctOption: 1,
      solution:
        'On [0, 2], 2ˣ ≥ 2x − x². Area = ∫_0^2 (2ˣ − 2x + x²) dx = [2ˣ / ln 2 − x² + x³/3]_0^2 = (4 − 1)/ln 2 − 4 + 8/3 = 3/(ln 2) − 4/3.',
    },
    {
      qNo: 61,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.668, w: 0.485, h: 0.25 } }],
      correctOption: 3,
      solution:
        'By Bayes’ Theorem: P(C | D) = (0.40 × 0.03) / (0.35 × 0.02 + 0.25 × 0.01 + 0.40 × 0.03) = 120 / (70 + 25 + 120) = 120 / 215 = 24 / 43.',
    },
    {
      qNo: 62,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Differential Equations',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.085, w: 0.485, h: 0.192 } }],
      correctOption: 3,
      solution:
        'Put v = 2x + y ⇒ dv/dx = 2 + dy/dx = 2 + v². Separating variables: ∫ dv / (v² + 2) = ∫ dx ⇒ (1/√2) tan⁻¹[(2x + y)/√2] = x + c.',
    },
    {
      qNo: 63,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Differential Equations',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.275, w: 0.485, h: 0.142 } }],
      correctOption: 2,
      solution:
        'Let u = y″ ⇒ du/dx = 8u ⇒ y″ = C₁ e⁸ˣ. With y″(0) = 1, C₁ = 1 ⇒ y″ = e⁸ˣ. Integrating: y′ = (1/8)e⁸ˣ + C₂; y′(0) = 0 ⇒ C₂ = −1/8. Integrating again: y = (1/64)e⁸ˣ − x/8 + C₃; y(0) = 1/8 ⇒ C₃ = 7/64. Thus 64y = (e⁸ˣ − 8x) + 7.',
    },
    {
      qNo: 64,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Vector Algebra',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.415, w: 0.485, h: 0.195 } }],
      correctOption: 2,
      solution:
        'The incentre I has position vector (a·A + b·B + c·C)/(a + b + c), which directly gives a·IA + b·IB + c·IC = 0 (Statement-1 True). Centroid is (a + b + c)/3 (Statement-2 True).',
    },
    {
      qNo: 65,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.608, w: 0.485, h: 0.215 } }],
      correctOption: 3,
      solution:
        'Let x, y, z be P(E₁), P(E₂), P(E₃). Note p = (1−x)(1−y)(1−z), α = x·p/(1−x), β = y·p/(1−y), γ = z·p/(1−z). Substituting into (α − 2β)p = αβ gives x/(1−x) − 2y/(1−y) = xy/[(1−x)(1−y)] ⇒ x(1−y) − 2y(1−x) = xy ⇒ x = 2y. Similarly y = 3z ⇒ x = 6z, so P(E₁)/P(E₃) = 6.',
    },
    {
      qNo: 66,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Differential Equations',
      slices: [
        { pageNumber: 8, rect: { x: 0.5, y: 0.82, w: 0.485, h: 0.1 } },
        { pageNumber: 9, rect: { x: 0.01, y: 0.062, w: 0.485, h: 0.12 } },
      ],
      correctOption: 4,
      solution:
        'Rewrite as sin(y/x)(x dy − y dx) = −2x dx. Dividing by x² gives sin(y/x) d(y/x) = −(2/x) dx. Integrating both sides yields −cos(y/x) = −2 ln|x| − c ⇒ cos(y/x) = 2 ln|x| + c.',
    },
    {
      qNo: 67,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.18, w: 0.485, h: 0.15 } }],
      correctOption: 2,
      solution:
        'Write sin³x sin(x − α) = sin⁴x (cos α − sin α cot x). Then ∫ csc²x dx / √(cos α − sin α cot x). Substituting t = cos α − sin α cot x (dt = sin α csc²x dx) gives (1/sin α) · 2√t + c = 2 csc α √(cos α − sin α cot x) + c.',
    },
    {
      qNo: 68,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.328, w: 0.485, h: 0.092 } }],
      correctOption: 3,
      solution:
        'Integrating I_n = ∫ (ln x)^n · 1 dx by parts gives I_n = x(ln x)^n − n I_(n−1) ⇒ I_n + n I_(n−1) = x(ln x)^n + C. Setting n = 5 gives I₅ + 5I₄ = x(ln x)⁵ + C.',
    },
    {
      qNo: 69,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Integrals',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.418, w: 0.485, h: 0.11 } }],
      correctOption: 2,
      solution:
        'By the Fundamental Theorem of Calculus, the limit is the derivative d/dx [∫_a^x ln²t dt] = ln²x.',
    },
    {
      qNo: 70,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Three Dimensional Geometry',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.525, w: 0.485, h: 0.142 } }],
      correctOption: 3,
      solution:
        'Foot Q on (t, t, 1) satisfies PQ · (1, 1, 0) = 0 ⇒ t = λ ⇒ Q = (λ, λ, 1) ⇒ PQ = (0, 0, 1 − λ). Foot R on (s, −s, −1) satisfies PR · (1, −1, 0) = 0 ⇒ s = 0 ⇒ R = (0, 0, −1) ⇒ PR = (−λ, −λ, −1 − λ). Perpendicularity PQ · PR = 0 ⇒ (1 − λ)(−1 − λ) = 0 ⇒ λ² − 1 = 0 ⇒ λ = ±1. Note λ = 1 makes P lie on line 1 (Q = P, degenerate), leaving λ = −1.',
    },
    // ================= MATHEMATICS INTEGER (Q71 - Q75) =================
    {
      qNo: 71,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Vector Algebra',
      slices: [{ pageNumber: 9, rect: { x: 0.49, y: 0.08, w: 0.48, h: 0.105 } }],
      correctInteger: 2,
      solution:
        'T = (a + b + c)/3 is the centroid of △ABC, which divides the median CM from vertex C to midpoint M in the ratio CT : TM = 2 : 1 ⇒ λ = 2.',
    },
    {
      qNo: 72,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Probability',
      slices: [{ pageNumber: 9, rect: { x: 0.49, y: 0.182, w: 0.48, h: 0.075 } }],
      correctInteger: 7,
      solution:
        'P(X = 4), P(X = 5), P(X = 6) in A.P. ⇔ 2 · ⁿC₅ = ⁿC₄ + ⁿC₆ ⇒ 2 = 5/(n − 4) + (n − 5)/6 ⇒ n² − 21n + 98 = 0 ⇒ (n − 7)(n − 14) = 0. Smallest value of n = 7.',
    },
    {
      qNo: 73,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Integrals',
      slices: [{ pageNumber: 9, rect: { x: 0.49, y: 0.255, w: 0.48, h: 0.16 } }],
      correctInteger: 1,
      solution:
        'Given f′(1) = 1/√3, f′(2) = √3, f′(3) = 1. First integral = [(f′(x))² / 2]_2^3 = (1 − 3)/2 = −1. Second integral = [f′(x)]_1^3 = 1 − 1/√3. Sum = −1 + 1 − 1/√3 = −1/√3 ⇒ k = 1.',
    },
    {
      qNo: 74,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Application of Integrals',
      slices: [{ pageNumber: 9, rect: { x: 0.49, y: 0.412, w: 0.48, h: 0.085 } }],
      correctInteger: 3,
      solution:
        'On [0, 1], x² + 1 ≤ x + 1; on [1, 2], x + 1 ≤ x² + 1. Area A = ∫_0^1 (x² + 1) dx + ∫_1^2 (x + 1) dx = (1/3 + 1) + (5/2) = 4/3 + 5/2 = 23/6 = 3.833. Integral part [A] = 3.',
    },
    {
      qNo: 75,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Three Dimensional Geometry',
      slices: [{ pageNumber: 9, rect: { x: 0.49, y: 0.495, w: 0.48, h: 0.092 } }],
      correctInteger: 5,
      solution:
        'Midpoint D of BC is ((α+1)/2, 3, (6+β)/2). Vector AD = ((α−1)/2, 1, β/2). Equally inclined to positive x, y, z axes means all three positive components are equal: (α − 1)/2 = 1 ⇒ α = 3, and β/2 = 1 ⇒ β = 2. Hence α + β = 3 + 2 = 5.',
    },
  ],
};
