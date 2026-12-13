import { RankersTestDef } from './types';

export const RANKERS_TEST_3: RankersTestDef = {
  id: 'jee_rankers_2026_p3',
  paperNumber: 3,
  name: 'JEE Rankers Test Series 3 – Paper 03',
  shortName: 'Paper 03',
  badge: 'Part Syllabus Test',
  seriesLabel: 'JEE Rankers Test Series 2026',
  pdfUrl: '/assets/aistudio/1000033702_d92b76a9.pdf',
  totalPages: 9,
  answerKeyPage: 9,
  totalQuestions: 75,
  durationMin: 180,
  maxMarks: 300,
  markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
  syllabus: {
    Physics: [
      'Electric Charges and Fields',
      'Electrostatic Potential and Capacitance',
      'Current Electricity',
      'Moving Charges and Magnetism',
      'Magnetism and Matter',
      'Electromagnetic Induction',
      'Alternating Current',
      'Electromagnetic Waves',
    ],
    Chemistry: [
      'Solutions',
      'Electrochemistry',
      'Chemical Kinetics',
      'General',
      'p Block Elements',
      'd & f Block Elements',
      'Qualitative analysis',
      'Co-ordination Compounds',
    ],
    Mathematics: [
      'Relations and Functions',
      'Inverse Trigonometric Functions',
      'Matrices',
      'Determinants',
      'Limit',
      'Continuity and Differentiability',
      'Application of Derivatives',
    ],
  },
  questions: [
    // ================= PHYSICS MCQ (Q1 - Q20) =================
    {
      qNo: 1,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electromagnetic Induction',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.47, w: 0.485, h: 0.132 } }],
      correctOption: 2,
      solution:
        'As the bar magnet falls through the copper tube, eddy currents induce an upward retarding magnetic force proportional to speed v. Once magnetic drag equals mg, net acceleration becomes zero and the magnet falls with an almost constant terminal speed.',
    },
    {
      qNo: 2,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Alternating Current',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.6, w: 0.485, h: 0.102 } }],
      correctOption: 1,
      solution:
        'In a series LCR circuit, impedance Z = √[R² + (X_L − X_C)²]. Increasing R unconditionally increases Z and decreases current I = V/Z (whereas changing L or C can either increase or decrease |X_L − X_C| depending on which dominates).',
    },
    {
      qNo: 3,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Moving Charges and Magnetism',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.7, w: 0.485, h: 0.15 } }],
      correctOption: 2,
      solution:
        'Angular frequency ω = (q/m)B = π × 2 = 2π rad/s. With v₀ = 10 î and B = −2 k̂, magnetic force q(v × B) points along +ŷ, deflecting velocity anticlockwise in the xy-plane by angle θ = ωt = 2π(1/12) = π/6. Thus v = 10(cos 30° î + sin 30° ĵ) = 5(√3 î + ĵ) m/s.',
    },
    {
      qNo: 4,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electric Charges and Fields',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.848, w: 0.485, h: 0.096 } }],
      correctOption: 1,
      solution:
        'By Newton’s third law and Coulomb’s law, electrostatic forces exerted by the two charges on each other are equal in magnitude and opposite in direction, so the ratio is 1 : 1.',
    },
    {
      qNo: 5,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electric Charges and Fields',
      slices: [{ pageNumber: 1, rect: { x: 0.5, y: 0.46, w: 0.485, h: 0.095 } }],
      correctOption: 1,
      solution:
        'F = kq²/r² ⇒ 0.144 = (9 × 10⁹) q² / (0.05)² ⇒ q² = (0.144 × 2.5 × 10⁻³) / (9 × 10⁹) = 4 × 10⁻¹⁴ ⇒ q = 2 × 10⁻⁷ C = 0.2 μC.',
    },
    {
      qNo: 6,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Alternating Current',
      slices: [{ pageNumber: 1, rect: { x: 0.5, y: 0.552, w: 0.485, h: 0.192 } }],
      correctOption: 4,
      solution:
        'From the graph, voltage V leads current I by π/4 (inductive RL circuit), so tan(π/4) = ωL / R = 1 ⇒ R = ωL = 100L. Checking option (4): R = 1 kΩ = 1000 Ω and 100 × 10 H = 1000 Ω.',
    },
    {
      qNo: 7,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electromagnetic Induction',
      slices: [{ pageNumber: 1, rect: { x: 0.5, y: 0.742, w: 0.485, h: 0.202 } }],
      correctOption: 1,
      solution:
        'Speed v = l/t = 0.5 / 2 = 0.25 m/s. Induced emf ε = Blv = 1 × 0.5 × 0.25 = 0.125 V. Work done = Joule heat = (ε² / R)·t = (0.125² / 10) × 2 = 3.125 × 10⁻³ J.',
    },
    {
      qNo: 8,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electric Charges and Fields',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.072, w: 0.485, h: 0.125 } }],
      correctOption: 2,
      solution:
        'Electric field E = V/d = 800 / 0.02 = 4 × 10⁴ V/m. At equilibrium qE = mg ⇒ q = (1.96 × 10⁻¹⁵ × 9.8) / (4 × 10⁴) = 4.8 × 10⁻¹⁹ C = 3e.',
    },
    {
      qNo: 9,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Alternating Current',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.195, w: 0.485, h: 0.275 } }],
      correctOption: 1,
      solution:
        'In a parallel LC circuit across an AC source, capacitor current I₁ leads V by π/2 while inductor current I₂ lags V by π/2, giving an exact phase difference of π between I₁ and I₂. Hence their instantaneous currents have opposite signs and equal magnitudes (2 A each) cancel to I = 0.',
    },
    {
      qNo: 10,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Alternating Current',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.468, w: 0.485, h: 0.45 } }],
      correctOption: 2,
      solution:
        'With ω = 200 rad/s: (I) X_C = 1/(200 × 500×10⁻⁶) = 10 Ω = R ⇒ φ = π/4, current leads (Q, S). (II) Pure inductor ⇒ φ = π/2, current lags (P, R). (III) X_L = 800 Ω, X_C = 1667 Ω > X_L ⇒ pure LC capacitive, φ = π/2, current leads (P, S). (IV) X_L = 1000 Ω = R ⇒ φ = π/4, current lags (Q, R).',
    },
    {
      qNo: 11,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electric Charges and Fields',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.072, w: 0.475, h: 0.122 } }],
      correctOption: 2,
      solution:
        'Coulomb’s inverse-square central force law F = kq₁q₂/r² has the exact mathematical form of Newton’s law of universal gravitation F = Gm₁m₂/r².',
    },
    {
      qNo: 12,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Current Electricity',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.192, w: 0.475, h: 0.188 } }],
      correctOption: 3,
      solution:
        'Equivalent emf E_eq = (E₁/r₁ + E₂/r₂)/(1/r₁ + 1/r₂) is a weighted average lying BETWEEN E₁ and E₂ (Statement I is wrong). Equivalent internal resistance r_eq = r₁r₂/(r₁ + r₂) is strictly smaller than both r₁ and r₂ (Statement II is correct).',
    },
    {
      qNo: 13,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electromagnetic Waves',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.378, w: 0.475, h: 0.192 } }],
      correctOption: 1,
      solution:
        'For a harmonic plane EM wave over a full cycle, both ⟨E⟩ = 0 and ⟨B⟩ = 0 (equal average values: A is true), and electric energy density equals magnetic energy density ⟨u_E⟩ = ⟨u_B⟩ = (1/4)ε₀E₀² (B is true).',
    },
    {
      qNo: 14,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electromagnetic Induction',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.568, w: 0.475, h: 0.35 } }],
      correctOption: 2,
      solution:
        'Equal di/dt gives V₁/V₂ = L₁/L₂ = 8/2 = 4 ⇒ V₂/V₁ = 1/4. Equal instantaneous power P = V·i gives i₁/i₂ = V₂/V₁ = 1/4 (so i₁/i₂ = 4 in option 2 is INCORRECT). Also W₂/W₁ = (L₂i₂²)/(L₁i₁²) = (1/4)(16) = 4.',
    },
    {
      qNo: 15,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Current Electricity',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.07, w: 0.485, h: 0.108 } }],
      correctOption: 2,
      solution:
        'Specific resistance (resistivity ρ) is an intrinsic property of the material and temperature, independent of wire dimensions. Since both wires are of the same material, the ratio is 1 : 1.',
    },
    {
      qNo: 16,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Moving Charges and Magnetism',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.175, w: 0.485, h: 0.258 } }],
      correctOption: 4,
      solution:
        'The net magnetic force on ANY closed current-carrying loop placed in a UNIFORM magnetic field B is identically zero (F = i (∮ dl) × B = 0). Therefore no uniform magnetic field can balance the weight mg of the coil (None of these).',
    },
    {
      qNo: 17,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electrostatic Potential and Capacitance',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.432, w: 0.485, h: 0.238 } }],
      correctOption: 2,
      solution:
        'Along +x (O → A → B): V goes 0 → −1 → −2 V per metre, so E_x = −∂V/∂x = +1 V/m. Along +y (O → C → D): V goes 0 → +1 → +2 V per metre, so E_y = −∂V/∂y = −1 V/m. Hence E = (î − ĵ) V/m.',
    },
    {
      qNo: 18,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Current Electricity',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.668, w: 0.485, h: 0.156 } }],
      correctOption: 1,
      solution:
        'Three parallel branches connect X and Y: top branch (R + R = 2R), middle branch (R + R = 2R), and bottom branch (R + R = 2R). Equivalent resistance R_eq = (2R) / 3 = 2R/3.',
    },
    {
      qNo: 19,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Electrostatic Potential and Capacitance',
      slices: [
        { pageNumber: 3, rect: { x: 0.01, y: 0.822, w: 0.485, h: 0.098 } },
        { pageNumber: 3, rect: { x: 0.5, y: 0.075, w: 0.48, h: 0.082 } },
      ],
      correctOption: 1,
      solution:
        'Null point x from centre of A satisfies 1/x² = 2/(0.8 − x)² ⇒ x = 0.8 / (1 + √2) ≈ 0.331 m and (0.8 − x) ≈ 0.469 m. Potential V = k(1/0.331 + 2/0.469) ≈ (9 × 10⁹)(3.02 + 4.27) ≈ 6.56 × 10¹⁰ V.',
    },
    {
      qNo: 20,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Moving Charges and Magnetism',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.155, w: 0.485, h: 0.15 } }],
      correctOption: 4,
      solution:
        'With E = 1 ĵ and B = 1 ĵ, motion along y is uniformly accelerated: y = (1/2)(qE/m)t² = (1/2)(1)(π²) = π²/2. In the xz-plane, circular motion has ω = qB/m = 1 rad/s and radius R = mv/(qB) = 1 m; initially v₀ = 1 î and q(v × B) = +k̂, so after angle ωt = π (half circle), x = 0 and z = 2R = 2 m. Coordinates: (0, π²/2, 2) m.',
    },
    // ================= PHYSICS INTEGER (Q21 - Q25) =================
    {
      qNo: 21,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Current Electricity',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.312, w: 0.485, h: 0.065 } }],
      correctInteger: 3,
      solution:
        'Each semicircular half has resistance 12 / 2 = 6 Ω. Across a diameter, the two 6 Ω halves are in parallel: R_eq = (6 × 6)/(6 + 6) = 3 Ω.',
    },
    {
      qNo: 22,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Electromagnetic Induction',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.375, w: 0.485, h: 0.115 } }],
      correctInteger: 2,
      solution:
        'Flux φ = (2/3)(9 − t²) reaches 0 at t = 3 s. Induced emf |ε| = |dφ/dt| = (4/3)t. Total heat H = ∫_0^3 (ε²/R) dt = (1/8) ∫_0^3 (16/9)t² dt = (2/9)[t³/3]_0^3 = (2/9)(9) = 2 J.',
    },
    {
      qNo: 23,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Electrostatic Potential and Capacitance',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.488, w: 0.485, h: 0.212 } }],
      correctInteger: 3,
      solution:
        'When the inner shell (radius r) is earthed, its potential becomes zero: V_inner = kq_in/r + kq/(3r) = 0 ⇒ q_in = −q/3. Thus charge of magnitude q/3 flows between the inner shell and earth, so n = 3.',
    },
    {
      qNo: 24,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Alternating Current',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.7, w: 0.485, h: 0.132 } }],
      correctInteger: 5,
      solution:
        'An AC ammeter reads total RMS current. When DC (3 A) and AC (RMS 4 A) superpose, I_rms = √(I_dc² + I_ac,rms²) = √(3² + 4²) = 5 A.',
    },
    {
      qNo: 25,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Electric Charges and Fields',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.83, w: 0.485, h: 0.085 } }],
      correctInteger: 4,
      solution:
        'Surface charge density σ = Q / (4πR²) ∝ 1/R². Therefore σ₁ : σ₂ = R₂² : R₁² = 4² : 2² = 16 : 4 = 4 : 1 ⇒ x = 4.',
    },

    // ================= CHEMISTRY MCQ (Q26 - Q45 — VERIFIED AGAINST PAGE 9 SCAN!) =================
    {
      qNo: 26,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Solutions',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.132, w: 0.485, h: 0.14 } }],
      correctOption: 4,
      solution:
        'Both urea and glucose are non-electrolytes (i = 1) at 1 M concentration, and mixing 1 M with 1 M still gives 1 M total solute molarity. Since π = iCRT is identical for all three, all are isotonic.',
    },
    {
      qNo: 27,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Electrochemistry',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.27, w: 0.485, h: 0.122 } }],
      correctOption: 1,
      solution:
        'Using ΔG° = −nFE°: for MnO₄⁻ → MnO₂ (n₃ = 3), n₃E₃° = n₁E₁° − n₂E₂° = 5(1.51) − 2(1.23) = 7.55 − 2.46 = 5.09 ⇒ E₃° = 5.09 / 3 = 1.70 V.',
    },
    {
      qNo: 28,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Kinetics',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.39, w: 0.485, h: 0.318 } }],
      correctOption: 2,
      solution:
        'Half-life t₁/₂ ∝ a^(1−n): Zero order (n=0) ⇒ t₁/₂ ∝ a (I→R); First order (n=1) ⇒ t₁/₂ independent of a (II→S); Second order (n=2) ⇒ t₁/₂ ∝ 1/a (III→Q); Third order (n=3) ⇒ t₁/₂ ∝ 1/a² (IV→P).',
    },
    {
      qNo: 29,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'd & f Block Elements',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.705, w: 0.485, h: 0.13 } }],
      correctOption: 4,
      solution:
        'Across the 3d series (Ti → V → Cr → Fe), atomic/ionic radius decreases and electronegativity increases, so covalent character increases and basic character of M(II) oxides decreases: TiO > VO > CrO > FeO.',
    },
    {
      qNo: 30,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Co-ordination Compounds',
      slices: [
        { pageNumber: 4, rect: { x: 0.01, y: 0.832, w: 0.485, h: 0.088 } },
        { pageNumber: 4, rect: { x: 0.51, y: 0.115, w: 0.48, h: 0.1 } },
      ],
      correctOption: 2,
      solution:
        'Complex [Co(NH₃)₃BrCl(NO₂)] is neutral (so metal name is cobalt(III), not cobaltate). Ligands in alphabetical order: triammine, bromido, chlorido, nitrito-N → Triamminebromidochloridonitrito-N-cobalt(III).',
    },
    {
      qNo: 31,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Co-ordination Compounds',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.215, w: 0.48, h: 0.168 } }],
      correctOption: 3,
      solution:
        'EAN = Z − OS + 2(CN): (1) [Cr(CO)₆]: 24+12=36, [Fe(CO)₅]: 26+10=36 (same); (2) [Cu(CN)₄]³⁻: 29−1+8=36, [Ni(CO)₄]: 28+8=36 (same); (3) [Co(NH₃)₆]²⁺: 27−2+12=37, [Ni(NH₃)₆]²⁺: 28−2+12=38 (DIFFERENT!); (4) [V(CO)₆]⁻: 23+1+12=36, [Co(H₂O)₆]³⁺: 27−3+12=36 (same).',
    },
    {
      qNo: 32,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Solutions',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.38, w: 0.48, h: 0.542 } }],
      correctOption: 1,
      solution:
        'Moles of ethanol = 34.5 / 46 = 0.75 mol in 0.5 kg water ⇒ molality m = 1.5 mol/kg. ΔT_f = K_f · m = 2 × 1.5 = 3 K ⇒ new freezing point T_f = 273 − 3 = 270 K. Vapour pressure increases with temperature and the solution curve lies below pure water, intersecting ice at 270 K (Option 1).',
    },
    {
      qNo: 33,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Electrochemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.078, w: 0.485, h: 0.248 } }],
      correctOption: 3,
      solution:
        'Initially conductance drops steeply as fast H⁺ ions of strong acid HCl are replaced by slower NH₄⁺ ions. After equivalence point x, excess weak base NH₄OH is barely ionized (and suppressed by common ion NH₄⁺), so conductance stays nearly flat (NH₄OH added to HCl).',
    },
    {
      qNo: 34,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Kinetics',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.325, w: 0.485, h: 0.265 } }],
      correctOption: 2,
      solution:
        'Observed rate law is Rate = k[H₂][ICl]. Mechanism I (elementary termolecular) would give k[H₂][ICl]² (inconsistent). Mechanism II has slow step H₂ + ICl → HCl + HI, giving Rate = k[H₂][ICl] (consistent: II only).',
    },
    {
      qNo: 35,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Qualitative analysis',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.588, w: 0.485, h: 0.254 } }],
      correctOption: 1,
      solution:
        'CuCl₂·2H₂O (Cu²⁺, d⁹) is green and paramagnetic (I→Q); Cu₂Cl₂ (Cu⁺, d¹⁰) is colourless and diamagnetic (II→P); CuO is black and basic (III→S); AgBr is photosensitive and used in photography (IV→R).',
    },
    {
      qNo: 36,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Co-ordination Compounds',
      slices: [
        { pageNumber: 5, rect: { x: 0.01, y: 0.84, w: 0.485, h: 0.08 } },
        { pageNumber: 5, rect: { x: 0.5, y: 0.082, w: 0.485, h: 0.065 } },
      ],
      correctOption: 4,
      solution:
        '[Co(NH₃)₄Cl₂]⁺ (both cis and trans forms) possesses a plane of symmetry (σ), so it is optically inactive. All three of (1), (2), and (3) are chiral and show optical activity.',
    },
    {
      qNo: 37,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'd & f Block Elements',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.145, w: 0.485, h: 0.248 } }],
      correctOption: 1,
      solution:
        'Statement (1) is FALSE: first ionisation enthalpy in the 3d series does NOT increase regularly from left to right (e.g., Cr < V, Cu < Ni, and irregular variations across Mn/Fe/Co/Ni due to d-orbital shielding and exchange energy).',
    },
    {
      qNo: 38,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Solutions',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.392, w: 0.485, h: 0.172 } }],
      correctOption: 4,
      solution:
        'Statement (4) is INCORRECT: an azeotrope is a constant-boiling MIXTURE of two components (not a single chemical compound), and its composition DOES change when external pressure is changed.',
    },
    {
      qNo: 39,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Electrochemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.562, w: 0.485, h: 0.108 } }],
      correctOption: 4,
      solution:
        'For a hydrogen electrode at 298 K, E_red = −0.0591 × pH. Moving from pH = 0 (E = 0 V) to pH = 7 (E = −0.0591 × 7 = −0.414 V) decreases the reduction potential by 0.41 V.',
    },
    {
      qNo: 40,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Kinetics',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.668, w: 0.485, h: 0.255 } }],
      correctOption: 3,
      solution:
        '(I) Incorrect: overall stoichiometry does not fix rate law unless known to be elementary. (II) Correct: ΔH° > 0 (endothermic) shifts forward on heating. (III) Correct: Δn = (3+1)−(2+1) = 1, matching the mole-fraction K_p expression. (IV) Incorrect: adding inert gas changes position, NEVER the equilibrium constant.',
    },
    {
      qNo: 41,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Co-ordination Compounds',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.098, w: 0.485, h: 0.202 } }],
      correctOption: 1,
      solution:
        'In [Co(NH₃)₅(CO₃)]Cl, NH₃ is neutral, CO₃²⁻ has −2 charge, and outer Cl⁻ is −1, giving Co oxidation state +3 (Statement I correct). With 5 NH₃ ligands in an octahedral (CN = 6) complex, CO₃²⁻ occupies 1 coordination site as a monodentate bivalent anion (Statement II correct).',
    },
    {
      qNo: 42,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Electrochemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.298, w: 0.485, h: 0.165 } }],
      correctOption: 4,
      solution:
        'From E°(Cu²⁺/Cu) = 0.337 V and E°(Cu⁺/Cu) = 0.521 V, we find E°(Cu²⁺/Cu⁺) = 2(0.337) − 0.521 = 0.153 V. For 2Cu⁺ → Cu + Cu²⁺, E°_cell = 0.521 − 0.153 = +0.368 V > 0, so Cu⁺ disproportionates (1 is true). Also E°(Cu/Cu²⁺) + E°(Cu⁺/Cu) = −0.337 + 0.521 = +0.184 V > 0 (3 is true). Both (1) and (3).',
    },
    {
      qNo: 43,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Kinetics',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.46, w: 0.485, h: 0.172 } }],
      correctOption: 4,
      solution:
        'By Arrhenius equation k = A e^(−E_a / RT), two different reactions may have different pre-exponential factors A₁ and A₂. Without knowing A₁ and A₂, the relationship between E₁ and E₂ cannot be determined.',
    },
    {
      qNo: 44,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'd & f Block Elements',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.63, w: 0.485, h: 0.235 } }],
      correctOption: 1,
      solution:
        'Both V²⁺ and Cr³⁺ have the d³ electronic configuration (3 unpaired electrons), giving similar violet aqueous colours due to analogous d–d transitions. Both Assertion and Reason are correct and Reason explains Assertion.',
    },
    {
      qNo: 45,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Solutions',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.098, w: 0.485, h: 0.215 } }],
      correctOption: 2,
      solution:
        'Given P_A = P_B ⇒ X_A P_A° = (1 − X_A) P_B° ⇒ X_A = P_B° / (P_A° + P_B°). Total pressure P_T = P_A + P_B = 2 X_A P_A° = 2 P_A° P_B° / (P_A° + P_B°).',
    },
    // ================= CHEMISTRY INTEGER (Q46 - Q50) =================
    {
      qNo: 46,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Electrochemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.33, w: 0.485, h: 0.125 } }],
      correctInteger: 1,
      solution:
        'Mixing equal volumes of 0.1 N NaOH and 0.1 N HCl produces 0.05 N NaCl solution with κ = 0.005 S cm⁻¹. Equivalent conductivity Λ_eq = (1000 × κ) / N = (1000 × 0.005) / 0.05 = 100 = 1 × 10² S cm² eq⁻¹ ⇒ x = 1.',
    },
    {
      qNo: 47,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Chemical Kinetics',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.452, w: 0.485, h: 0.128 } }],
      correctInteger: 8,
      solution:
        'For A₂(g) → B(g) + (1/2)C(g), if partial pressure of A₂ drops by x, total pressure increases by (1 + 1/2 − 1)x = x/2. Given ΔP = 120 − 100 = 20 mm ⇒ x/2 = 20 ⇒ x = 40 mm in 5 min. Average rate of disappearance of A₂ = 40 / 5 = 8 mm min⁻¹.',
    },
    {
      qNo: 48,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'd & f Block Elements',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.578, w: 0.485, h: 0.14 } }],
      correctInteger: 3,
      solution:
        '(i) Unpaired e⁻: V²⁺(3) < Cr²⁺(4) < Mn²⁺(5) > Fe²⁺(4) (wrong). (ii) Ionic radii of M²⁺ decrease across 3d: Ni²⁺ < Co²⁺ < Fe²⁺ < Mn²⁺ (correct). (iii) Stability in water (E° M³⁺/M²⁺): Co³⁺ < Fe³⁺ < Cr³⁺ < Sc³⁺ (correct). (iv) Number of oxidation states increases Sc < Ti < Cr < Mn (correct). Total correct = 3.',
    },
    {
      qNo: 49,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Co-ordination Compounds',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.715, w: 0.485, h: 0.045 } }],
      correctInteger: 4,
      solution:
        'In an octahedral [MA₃BCD] complex (A = Cl, B = Br, C = SCN, D = NO₂), there is 1 fac-isomer (all three Cl mutually cis) and 3 mer-isomers (choosing which of B, C, or D lies trans to the unique Cl). Total geometrical isomers = 1 + 3 = 4.',
    },
    {
      qNo: 50,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Solutions',
      slices: [{ pageNumber: 6, rect: { x: 0.5, y: 0.758, w: 0.485, h: 0.105 } }],
      correctInteger: 1,
      solution:
        'Mercurous nitrate Hg₂(NO₃)₂ dissociates into Hg₂²⁺ + 2NO₃⁻ (van’t Hoff factor i = 3). ΔT_f = i K_f m ⇒ 5.58 = 3 × 1.86 × m ⇒ m = 5.58 / 5.58 = 1 mol/kg.',
    },

    // ================= MATHEMATICS MCQ (Q51 - Q70) =================
    {
      qNo: 51,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Matrices',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.132, w: 0.485, h: 0.098 } }],
      correctOption: 4,
      solution:
        'A = [[1, 1], [0, 1]] ⇒ A¹⁰ = [[1, 10], [0, 1]], and adj(A¹⁰) = [[1, −10], [0, 1]]. Thus B = 10A¹⁰ + adj(A¹⁰) = [[11, 90], [0, 11]]. Sum of entries b₁ + b₂ + b₃ + b₄ = 11 + 90 + 0 + 11 = 112.',
    },
    {
      qNo: 52,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Matrices',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.228, w: 0.485, h: 0.122 } }],
      correctOption: 3,
      solution:
        'By Cayley–Hamilton, A² − (a+d)A + (ad−bc)I = 0. Since a + d = 2, A² − 2A = −(det A)I. Thus Aᵀ = −(det A)I is scalar, forcing b = c = 0 and a = d = 1 ⇒ det A = 1, giving Aᵀ = −I which contradicts a = d = 1. Hence S is empty.',
    },
    {
      qNo: 53,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.348, w: 0.485, h: 0.195 } }],
      correctOption: 1,
      solution:
        'At x = 2020, [2020/20] = 101, so 2020 − f(2020) = 2020 − 80[f(2020)/80] ⇒ f(2020) = 80[f(2020)/80], meaning f(2020) is a multiple of 80! Between 1990 and 2050, the unique multiple of 80 is 80 × 25 = 2000.',
    },
    {
      qNo: 54,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Inverse Trigonometric Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.542, w: 0.485, h: 0.155 } }],
      correctOption: 3,
      solution:
        'For x ∈ [−1, 1], tan⁻¹x ≥ π/2 − sin⁻¹x = cos⁻¹x requires x > 0 and tan(cos⁻¹x) ≤ x ⇒ √(1 − x²)/x ≤ x ⇒ 1 − x² ≤ x⁴ ⇒ x⁴ + x² − 1 ≥ 0 ⇒ x² ≥ (√5 − 1)/2 ⇒ x ∈ [√((√5 − 1)/2), 1].',
    },
    {
      qNo: 55,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Inverse Trigonometric Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.695, w: 0.485, h: 0.138 } }],
      correctOption: 2,
      solution:
        'RHS = log_{√π}(π/√18) = log_π(π²/18). Thus sin⁻¹x · cos⁻¹x = π²/18. Since sin⁻¹x + cos⁻¹x = π/2, solving t(π/2 − t) = π²/18 gives t = π/6 or π/3 ⇒ x₁ = 1/2, x₂ = √3/2. Hence x₁² + x₂² = 1/4 + 3/4 = 1 ⇒ tan⁻¹(1) = π/4.',
    },
    {
      qNo: 56,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Limit',
      slices: [
        { pageNumber: 7, rect: { x: 0.01, y: 0.83, w: 0.485, h: 0.085 } },
        { pageNumber: 7, rect: { x: 0.5, y: 0.112, w: 0.485, h: 0.152 } },
      ],
      correctOption: 1,
      solution:
        '0/0 form at x = 0 since 2f(0) − 1 = 0 and 3g(0) − 1 = 0. By L’Hôpital’s Rule: lim_{x→0} [2f′(2x² + 3x)(4x + 3)] / [3g′(x)] = (2 × 1 × 3) / (3 × 2) = 1.',
    },
    {
      qNo: 57,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Determinants',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.262, w: 0.485, h: 0.135 } }],
      correctOption: 3,
      solution:
        'Expanding Δ_r along Row 1: Δ_r = (n−2)C_(r−2)(−1) − (n−2)C_(r−1)(−2) + (n−2)C_r(1) = −(n−2)C_(r−2) + 2(n−2)C_(r−1) + (n−2)C_r. Summing (−2)^r Δ_r over r = 2..n using binomial identities evaluates to 2n for even n ≥ 3.',
    },
    {
      qNo: 58,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.395, w: 0.485, h: 0.102 } }],
      correctOption: 3,
      solution:
        'For x ∈ (√2, √3), 1/x ∈ (0, 1) so {1/x} = 1/x, and x² ∈ (2, 3) so {x²} = x² − 2. Equating x² − 2 = 1/x ⇒ x³ − 2x − 1 = 0 ⇒ (x + 1)(x² − x − 1) = 0 ⇒ x² = x + 1. Then x⁴ − 3/x = (x + 1)² − 3(x² − 2) = x² + 2x + 1 − 3(x + 1) + 6 = x² − x + 4 = 1 + 4 = 5.',
    },
    {
      qNo: 59,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.495, w: 0.485, h: 0.155 } }],
      correctOption: 3,
      solution:
        'For x ∈ (2, 3), u = x² − 4x + 3 = (x − 2)² − 1 ∈ (−1, 0), so f′(u) > 0 for u ∈ (−1, 0). For g(x) = f(sin x), g′(x) = f′(sin x) cos x > 0 when sin x ∈ (−1, 0) AND cos x > 0 (4th quadrant), i.e., x ∈ ⋃ ((4n − 1)π/2, 2nπ).',
    },
    {
      qNo: 60,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 7, rect: { x: 0.5, y: 0.648, w: 0.485, h: 0.125 } }],
      correctOption: 2,
      solution:
        'If the hypotenuse makes angle θ with the base, its length is L(θ) = a sec θ + b csc θ. Setting L′(θ) = 0 gives tan³θ = b/a ⇒ L_min = (a^(2/3) + b^(2/3))^(3/2), so k = 2.',
    },
    {
      qNo: 61,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Continuity and Differentiability',
      slices: [
        { pageNumber: 7, rect: { x: 0.5, y: 0.77, w: 0.485, h: 0.145 } },
        { pageNumber: 8, rect: { x: 0.01, y: 0.088, w: 0.485, h: 0.115 } },
      ],
      correctOption: 3,
      solution:
        'S₁: d²x/dy² = −(d²y/dx²)(dy/dx)⁻³ is True. S₂: d²y/dx² = −(d²x/dy²)(dx/dy)⁻³ = −(d²x/dy²)(dy/dx)³, NOT (dy/dx)⁻³ (False). S₃: If f·g is discontinuous at a, at least one of f, g is discontinuous, not necessarily both (False). S₄: By Rolle’s Theorem contrapositive, f′(c) ≠ 0 on (a, b) implies f(a) ≠ f(b) (True). Code: TFFT.',
    },
    {
      qNo: 62,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Determinants',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.2, w: 0.485, h: 0.108 } }],
      correctOption: 3,
      solution:
        'Factoring abc from Col 1 and simplifying Δ = abc · (a − b)(b − c)(c − a)(a + b + c) = 0. Since a, b, c are distinct and nonzero, a + b + c = 0 ⇒ 3(a + b + c) = 0.',
    },
    {
      qNo: 63,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.305, w: 0.485, h: 0.138 } }],
      correctOption: 4,
      solution:
        'sec²a − tan²b = 1 ⇔ (1 + tan²a) − tan²b = 1 ⇔ tan²a = tan²b. Equality of a function (tan²a = tan²b) is automatically reflexive, symmetric, and transitive — i.e., an equivalence relation.',
    },
    {
      qNo: 64,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.44, w: 0.485, h: 0.138 } }],
      correctOption: 1,
      solution:
        'For f(x) = (1 + x)^0.6 / (1 + x^0.6) on [0, 1], f′(x) < 0 on (0, 1), so f is strictly decreasing on [0, 1]. Maximum is K = f(0) = 1, and minimum is k = f(1) = 2^0.6 / 2 = 2^(−0.4). Ordered pair (k, K) = (2^(−0.4), 1).',
    },
    {
      qNo: 65,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.575, w: 0.485, h: 0.16 } }],
      correctOption: 1,
      solution:
        'Functional equation f(x·f(y)) = f(xy) + x for x, y > 0 is satisfied by f(x) = x + 1 (check: (x(y+1)) + 1 = xy + x + 1 = f(xy) + x). As x → 0, f(x) → 1, so λ = lim_{u→1} (u^(1/3) − 1)/(u^(1/2) − 1) = (1/3)/(1/2) = 2/3. Thus λ·f(1/2) = (2/3)(3/2) = 1.',
    },
    {
      qNo: 66,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Inverse Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.732, w: 0.485, h: 0.192 } }],
      correctOption: 1,
      solution:
        'For t ∈ (0, 1), sin⁻¹t > t > tan⁻¹t, and both sin⁻¹ and tan⁻¹ are increasing. Since 1/√e > 1/√π (as e < π), x = 1/√e > y = 1/√π ⇒ sin⁻¹x > tan⁻¹x > tan⁻¹y. Both statements are true and Statement-2 correctly explains Statement-1.',
    },
    {
      qNo: 67,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.082, w: 0.485, h: 0.105 } }],
      correctOption: 2,
      solution:
        'Divide by x³ (x ≠ 0) and put t = x + 1/x (|t| ≥ 2). Expression becomes (t³ − 3t) − 6(t² − 2) + 12t + a = t³ − 6t² + 9t + 12 + a. For x > 0 (t ≥ 2), need a ≥ −min_{t≥2}(t³ − 6t² + 9t + 12) = −12 (attained at t = 3). For x < 0 (t ≤ −2), need t³ − 6t² + 9t + 12 + a ≤ 0 ⇒ a ≤ −max_{t≤−2}(t³ − 6t² + 9t + 12) = −(−8 − 24 − 18 + 12) = 38. Hence a ∈ [−12, 38].',
    },
    {
      qNo: 68,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Matrices',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.185, w: 0.485, h: 0.092 } }],
      correctOption: 3,
      solution:
        'A + B = AB ⇒ (A − I)(B − I) = I. Since finite square matrices with one-sided inverse commute with their inverse, (B − I)(A − I) = I ⇒ BA − A − B + I = I ⇒ BA = A + B = AB.',
    },
    {
      qNo: 69,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.275, w: 0.485, h: 0.168 } }],
      correctOption: 3,
      solution:
        'On (−1, 2): for x ∈ (−1, 0], g(x) = 2 + x ∈ (1, 2], so g(g(x)) = 2 − (2 + x) = −x? Wait: g(x) = 2 − |x + 1|. For x ∈ (−1, 2), x + 1 > 0 ⇒ g(x) = 1 − x ∈ (−1, 2), so g(g(x)) = 1 − (1 − x) = x! Check (1): for x ∈ (0, 1), g(x) = 1 − x ∈ (0, 1), f(g(x)) = 1 + |(1 − x) − 1| = 1 + x ≠ x − 1. Check (2): for x ∈ (−1, 1), f(x) = 2 − x ∈ (1, 3), f(f(x)) = 1 + (2 − x − 1) = 2 − x ≠ x. Thus only (3) holds.',
    },
    {
      qNo: 70,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.44, w: 0.485, h: 0.135 } }],
      correctOption: 3,
      solution:
        'Comparing degrees: deg(f) = (deg(f) − 1) + (deg(f) − 2) ⇒ deg(f) = 3. Let f(x) = ax³ + bx² + cx + d. Comparing x³: 27a = (3a)(6a) ⇒ a = 3/2. Comparing lower terms yields b = c = d = 0, so f(x) = (3/2)x³. Then f′(x) = (9/2)x² and f″(x) = 9x. At x = 2: f′(2) = 18 and f″(2) = 18 ⇒ f″(2) − f′(2) = 0.',
    },
    // ================= MATHEMATICS INTEGER (Q71 - Q75) =================
    {
      qNo: 71,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Limit',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.592, w: 0.485, h: 0.075 } }],
      correctInteger: 1,
      solution:
        'Dividing Row 1 by x² is equivalent to keeping Row 1 and dividing Row 2 by x² (since Row 2 has x³, x², x). As x → 0, expand along Row 1: f(x) = sin x (x² − x) − cos x (x³ − 2x²) + tan x (x³ − 2x³) = −x² + 2x² + O(x³) = x² + O(x³). Hence lim_{x→0} f(x)/x² = 1.',
    },
    {
      qNo: 72,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.665, w: 0.485, h: 0.07 } }],
      correctInteger: 1,
      solution:
        'f is non-decreasing and g is non-increasing, so h(x) = f(g(x)) is non-increasing on [1, 10] with codomain [1, 10]. Since h(1) = 1 and h(x) ≥ 1 everywhere, 1 = h(1) ≥ h(7) ≥ 1 ⇒ h(7) = 1.',
    },
    {
      qNo: 73,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Inverse Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.732, w: 0.485, h: 0.075 } }],
      correctInteger: 31,
      solution:
        'Simplify denominator: (r² + r + 1)(r² − r + 1) − 2r³ = r⁴ − 2r³ + r² + 1 = 1 + r²(r − 1)². Numerator 2r − 1 = r² − (r − 1)². Thus each term is tan⁻¹(r²) − tan⁻¹((r − 1)²), telescoping to tan⁻¹(n²) − tan⁻¹(0) = tan⁻¹(n²). Setting tan(tan⁻¹(n²)) = n² = 961 gives n = 31.',
    },
    {
      qNo: 74,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Application of Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.805, w: 0.485, h: 0.062 } }],
      correctInteger: 18,
      solution:
        'From Q70 above, the unique non-zero polynomial solving f(3x) = f′(x)·f″(x) is f(x) = (3/2)x³. Its second derivative is f″(x) = 9x, so f″(2) = 18.',
    },
    {
      qNo: 75,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Continuity and Differentiability',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.865, w: 0.485, h: 0.055 } }],
      correctInteger: 7,
      solution:
        'Notice f(0) = 0 + 0 + 0 + e⁰ = 1, so g(1) = 0. Differentiating: f′(x) = 20x⁴ + 9x² + 4x + (1/7)e^(x/7) ⇒ f′(0) = 1/7. Therefore g′(1) = 1 / f′(0) = 7.',
    },
  ],
};
