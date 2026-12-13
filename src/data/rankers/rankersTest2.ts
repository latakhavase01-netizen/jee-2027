import { RankersTestDef } from './types';

export const RANKERS_TEST_2: RankersTestDef = {
  id: 'jee_rankers_2026_p2',
  paperNumber: 2,
  name: 'JEE Rankers Test Series 2 – Paper 02',
  shortName: 'Paper 02',
  badge: 'Part Syllabus Test',
  seriesLabel: 'JEE Rankers Test Series 2026',
  pdfUrl: '/assets/aistudio/1000033691_4fc477e5.pdf',
  totalPages: 10,
  answerKeyPage: 10,
  totalQuestions: 75,
  durationMin: 180,
  maxMarks: 300,
  markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
  syllabus: {
    Physics: [
      'Mechanical Properties of Solids',
      'Mechanical Properties of Fluids',
      'Thermal Properties of Matter',
      'Thermodynamics',
      'Kinetic Theory',
      'Oscillations',
      'Waves',
    ],
    Chemistry: [
      'Redox Reactions',
      'p Block Elements (Group 13 and 14)',
      'Some Basic Concept of Organic Chemistry',
      'Hydrocarbon',
    ],
    Mathematics: [
      'Relations and Functions',
      'Straight Lines',
      'Conic Sections',
      'Introduction to Three Dimensional Geometry',
      'Limits and Derivatives',
      'Statistics',
      'Probability',
      'Complex Numbers',
    ],
  },
  questions: [
    // ================= PHYSICS MCQ (Q1 - Q20) =================
    {
      qNo: 1,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Mechanical Properties of Fluids',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.425, w: 0.485, h: 0.352 } }],
      correctOption: 1,
      solution:
        'Efflux speed at height H/4 is v = √[2g(H − H/4)] = √(3gH/2). Reaction thrust of jet is F = ρa v² = (3/2)ρagH. Its horizontal component balanced by the spring is F cos 45° = (3ρagH)/(2√2) = k·x ⇒ x = 3ρagH / (2√2 k).',
    },
    {
      qNo: 2,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 1, rect: { x: 0.01, y: 0.775, w: 0.485, h: 0.155 } }],
      correctOption: 3,
      solution:
        'From the first law, dQ = dU + dW. Given dW = η dQ, so dU = (1 − η)dQ ⇒ C_v dT = (1 − η) C dT ⇒ C = C_v / (1 − η). For an ideal diatomic gas, C_v = 5R/2, giving C = 5R / [2(1 − η)].',
    },
    {
      qNo: 3,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 1, rect: { x: 0.51, y: 0.405, w: 0.48, h: 0.2 } }],
      correctOption: 2,
      solution:
        'Using T = PV/R: at V = V₀, P₁ = P₀/(1 + 1) = P₀/2 ⇒ T₁ = P₀V₀/(2R). At V = 2V₀, P₂ = P₀/(1 + 1/4) = 4P₀/5 ⇒ T₂ = (4P₀/5)(2V₀)/R = 8P₀V₀/(5R). Change ΔT = T₂ − T₁ = (16 − 5)P₀V₀/(10R) = 11P₀V₀ / (10R).',
    },
    {
      qNo: 4,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Waves',
      slices: [{ pageNumber: 1, rect: { x: 0.51, y: 0.602, w: 0.48, h: 0.175 } }],
      correctOption: 3,
      solution:
        'Equal compressibility means equal bulk modulus B, so speed v = √(B/ρ) ∝ 1/√ρ. First overtone of closed pipe: f₁ = 3v₁/(4L). First overtone of open pipe: f₂ = v₂/L_open. Equating f₁ = f₂ gives L_open = (4L/3)(v₂/v₁) = (4L/3)√(ρ₁/ρ₂).',
    },
    {
      qNo: 5,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [
        { pageNumber: 1, rect: { x: 0.51, y: 0.775, w: 0.48, h: 0.155 } },
        { pageNumber: 2, rect: { x: 0.01, y: 0.068, w: 0.48, h: 0.08 } },
      ],
      correctOption: 1,
      solution:
        'Immediately after impulse J, left block has v₁(0) = J/m and right block has 0. Velocity of centre of mass is v_cm = J/(2m). In the CM frame, left block starts at equilibrium with speed +J/(2m) and oscillates with v_rel(t) = (J/2m) cos(ωt). Adding v_cm gives v₁(t) = (J/2m)[1 + cos(ωt)].',
    },
    {
      qNo: 6,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.148, w: 0.485, h: 0.268 } }],
      correctOption: 1,
      solution:
        'At displacement x moving towards O with speed v, phase angle φ from extreme satisfies tan φ = v/(ωx) = vT/(2πx) (or sin/cos with reference circle). Moving toward mean position to opposite extreme and back to P sweeps angle 2(π − φ) = 2π − 2 tan⁻¹(vT/(2πx)), taking time t = (T/π)[π − tan⁻¹(vT/(2πx))].',
    },
    {
      qNo: 7,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Mechanical Properties of Solids',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.415, w: 0.485, h: 0.15 } }],
      correctOption: 2,
      solution:
        'Gravitational potential V(x) = −∫_∞^x E dx = −∫_∞^x (K/x³) dx = [K/(2x²)]_∞^x = K / (2x²).',
    },
    {
      qNo: 8,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Mechanical Properties of Fluids',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.562, w: 0.485, h: 0.162 } }],
      correctOption: 1,
      solution:
        'At terminal velocity, downward net weight equals viscous drag: (4/3)πr³(ρ₁ − ρ₂)g = k·r·v ⇒ v = 4πgr²(ρ₁ − ρ₂) / (3k).',
    },
    {
      qNo: 9,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermal Properties of Matter',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.722, w: 0.485, h: 0.205 } }],
      correctOption: 3,
      solution:
        'With no external torque, angular momentum is conserved: (2/5)m a₀² ω₀ = (2/5)m a² ω ⇒ ω = (a₀/a)² ω₀.',
    },
    {
      qNo: 10,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 2, rect: { x: 0.5, y: 0.062, w: 0.485, h: 0.115 } }],
      correctOption: 1,
      solution:
        'Average acceleration over one full period is Δv / T = [v(T) − v(0)] / T = 0, because velocity repeats identically after every complete cycle.',
    },
    {
      qNo: 11,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 2, rect: { x: 0.5, y: 0.178, w: 0.485, h: 0.2 } }],
      correctOption: 2,
      solution:
        'Inside a uniform-density Earth tunnel, motion is SHM about the centre with ω = √(g/R) and amplitude R. The ball travels distance R to hit the centre with speed v = ωR, rebounds with speed e·v = 0.2ωR, reaching maximum amplitude A₁ = e·R = R/5 before returning to the centre. Total distance before 2nd collision = R + 2(R/5) = 7R/5.',
    },
    {
      qNo: 12,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 2, rect: { x: 0.5, y: 0.378, w: 0.485, h: 0.205 } }],
      correctOption: 2,
      solution:
        'For unit mass, initial volume V₁ = 1/ρ₁ and final volume V₂ = 1/ρ₂. Work done W = P₀(V₂ − V₁) = P₀(1/ρ₂ − 1/ρ₁). By first law, ΔU = Q − W = Q + P₀(1/ρ₁ − 1/ρ₂).',
    },
    {
      qNo: 13,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 2, rect: { x: 0.5, y: 0.58, w: 0.485, h: 0.19 } }],
      correctOption: 3,
      solution:
        'Semi-major axis of the elliptical orbit is a = (r + R)/2. By Kepler’s third law, T = 2π√(a³/GM) = 2π√[(r + R)³ / (8GM)] = π√[(r + R)³ / (2GM)].',
    },
    {
      qNo: 14,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 2, rect: { x: 0.5, y: 0.768, w: 0.485, h: 0.15 } }],
      correctOption: 2,
      solution:
        'Potential per unit mass is U = 50x² + 100 J/kg, so acceleration a = −dU/dx = −100x. Comparing with a = −ω²x gives ω² = 100 ⇒ ω = 10 rad/s. Frequency f = ω/(2π) = 10/(2π) = 5/π Hz.',
    },
    {
      qNo: 15,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.052, w: 0.485, h: 0.18 } }],
      correctOption: 1,
      solution:
        'For a geostationary satellite, ω²r = GM/r² = gR²/r² ⇒ r³ = gR²T² / (4π²) ⇒ r = (gR²T² / 4π²)^(1/3).',
    },
    {
      qNo: 16,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Mechanical Properties of Fluids',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.23, w: 0.485, h: 0.232 } }],
      correctOption: 3,
      solution:
        'Total hydrostatic force on the 1 m × 1 m gate is F_w = (1/2)ρg(1)(1)² = ρg/2 acting at depth 2/3 m (i.e., 2/3 − 1/2 = 1/6 m below the midpoint hinge). Balancing torque about the hinge: F × (1/2) = (ρg/2) × (1/6) ⇒ F = ρg/6.',
    },
    {
      qNo: 17,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermal Properties of Matter',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.462, w: 0.485, h: 0.18 } }],
      correctOption: 1,
      solution:
        'Steady heat flux J = −K(dT/dx) = −(α/T)(dT/dx). Integrating J ∫_0^L dx = α ∫_{T₁}^{T₂} (dT/T) gives J·L = α ln(T₂/T₁) ⇒ J = (α/L) ln(T₂/T₁).',
    },
    {
      qNo: 18,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Waves',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.64, w: 0.485, h: 0.182 } }],
      correctOption: 4,
      solution:
        'Path difference Δx = AP − BP = 0.5 m = λ/2 introduces a phase lag of π for wave A relative to B. With initial phase lead +π/3, net phase difference at P is Δφ = π/3 − π = −2π/3. Resultant amplitude R = √(a² + a² + 2a² cos(2π/3)) = √(2a² − a²) = a.',
    },
    {
      qNo: 19,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Thermal Properties of Matter',
      slices: [
        { pageNumber: 3, rect: { x: 0.01, y: 0.822, w: 0.485, h: 0.1 } },
        { pageNumber: 3, rect: { x: 0.51, y: 0.048, w: 0.48, h: 0.085 } },
      ],
      correctOption: 4,
      solution:
        'Heat current H = −KA(dT/dx) = −αAT(dT/dx). Integrating over length l from T₁ to T₂ gives H·l = αA(T₁² − T₂²)/2 ⇒ H = Aα(T₁² − T₂²) / (2l).',
    },
    {
      qNo: 20,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Mechanical Properties of Solids',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.13, w: 0.48, h: 0.17 } }],
      correctOption: 2,
      solution:
        'Bulk modulus applies to solids, liquids, and gases because all three resist volume change (Assertion True). Young’s modulus applies only to solids since liquids and gases cannot sustain linear tensile stress (Reason True, but not the explanation of why bulk modulus exists for all three states).',
    },
    // ================= PHYSICS INTEGER (Q21 - Q25) =================
    {
      qNo: 21,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Mechanical Properties of Solids',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.312, w: 0.48, h: 0.13 } }],
      correctInteger: 2,
      solution:
        'Tension in a rotating thin ring of mass m and radius R is T = mω²R / (2π). Setting T = σ₀A gives ω_max = √(2πσ₀A / mR), so x = 2.',
    },
    {
      qNo: 22,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Waves',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.44, w: 0.48, h: 0.088 } }],
      correctInteger: 3,
      solution:
        'Comparing k = π/3 cm⁻¹ with k = 2π/λ gives λ = 6 cm. Separation between two consecutive nodes is λ/2 = 3 cm.',
    },
    {
      qNo: 23,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Thermal Properties of Matter',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.525, w: 0.48, h: 0.172 } }],
      correctInteger: 6,
      solution:
        'When ice has frozen from outer radius R inward to radius r, thermal resistance of spherical shell [r, R] is (1/r − 1/R)/(4πK). Heat rate = 4πKθ / (1/r − 1/R) = −4πr²ρL (dr/dt). Integrating r from R to 0: t = (ρL / Kθ) ∫_0^R (r − r²/R) dr = (ρL / Kθ)(R²/2 − R²/3) = ρLR² / (6Kθ) ⇒ x = 6.',
    },
    {
      qNo: 24,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Mechanical Properties of Solids',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.695, w: 0.48, h: 0.118 } }],
      correctInteger: 3,
      solution:
        'Since g = (4/3)πGρR, R_p/R_e = (g_p/g_e)(ρ_e/ρ_p) = (√6 / 11)(3/2). Escape speed v_e = √(2gR), so v_p / v_e = √[(g_p/g_e)(R_p/R_e)] = (√6 / 11)√(3/2) = 3/11. With v_e = 11 km/s, v_p = 3 km/s.',
    },
    {
      qNo: 25,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Oscillations',
      slices: [{ pageNumber: 3, rect: { x: 0.51, y: 0.81, w: 0.48, h: 0.105 } }],
      correctInteger: 2,
      solution:
        'In water (ρ_w = 1000 kg/m³), effective gravity is g_eff = g(1 − ρ_w/ρ_b) = g(1 − 3/4) = g/4. Therefore t/t₀ = √(g / g_eff) = √4 = 2.',
    },

    // ================= CHEMISTRY MCQ (Q26 - Q45) =================
    {
      qNo: 26,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.12, w: 0.485, h: 0.328 } }],
      correctOption: 4,
      solution:
        'Birch reduction (Li/EtOH/NH₃) of an electron-donating substituent (-OMe and -Me) retains both substituents on the remaining double bonds of the 1,4-cyclohexadiene (A). Subsequent ozonolysis with 1 equiv. O₃ selectively cleaves the more electron-rich enol-ether double bond to yield the ester (-CO₂Me) and aldehyde (-CHO) product shown in option (4).',
    },
    {
      qNo: 27,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.448, w: 0.485, h: 0.264 } }],
      correctOption: 3,
      solution:
        'C₈H₁₄ has 2 degrees of unsaturation; hydrogenation gives C₈H₁₆ (1 ring), which forms ONLY ONE monochloro product upon Cl₂/hν — meaning all 16 H atoms of C₈H₁₆ are equivalent! That uniquely identifies cyclooctane, so the original alkene M is cyclooctene (option 3).',
    },
    {
      qNo: 28,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.71, w: 0.485, h: 0.215 } }],
      correctOption: 2,
      solution:
        'Part I: I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻ ⇒ mmol of I₂ = (1/2)(15 × 0.4) = 3 mmol. Part II: 3I₂ + 6OH⁻ → 5I⁻ + IO₃⁻ + 3H₂O (1 mol I₂ consumes 2 mol OH⁻). Initial OH⁻ = 100 × 0.3 = 30 mmol; residual OH⁻ neutralized by 10 mL of 0.3 M H₂SO₄ = 2 × 3 = 6 mmol. Consumed OH⁻ = 24 mmol ⇒ mmol of I₂ in Part II = 24/2 = 12 mmol. Total I₂ = 15 mmol in 150 mL ⇒ [I₂] = 15/150 = 0.1 M.',
    },
    {
      qNo: 29,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 4, rect: { x: 0.5, y: 0.105, w: 0.485, h: 0.242 } }],
      correctOption: 2,
      solution:
        'The principal group is -COOH attached directly to the cyclohexene ring (suffix: carboxylic acid, C1 carries -COOH). Numbering to give the double bond the lowest locant (C2=C3) places -OMe at C5 and -Cl at C6: 6-Chloro-5-methoxycyclohex-2-ene carboxylic acid.',
    },
    {
      qNo: 30,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 4, rect: { x: 0.5, y: 0.345, w: 0.485, h: 0.275 } }],
      correctOption: 3,
      solution:
        'p-Xylene has four equivalent ring positions, each ortho to one -CH₃ and meta to the other. Sulfonation with conc. H₂SO₄ at 80°C introduces -SO₃H at one of these four equivalent positions (2,5-dimethylbenzenesulfonic acid, option 3).',
    },
    {
      qNo: 31,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 4, rect: { x: 0.5, y: 0.62, w: 0.485, h: 0.308 } }],
      correctOption: 4,
      solution:
        '(I) Na₃PO₄ (M=164) reacts with 2HCl (n=2) ⇒ E = 164/2 = 82 (R). (II) Ca₃(PO₄)₂ (M=310) has total cation charge n=6 ⇒ E = 310/6 = 51.67 (P). (III) Na₂CO₃ (M=106) reacts with 1 HClO₄ (n=1) ⇒ E = 106 (S). (IV) H₂C₂O₄·2H₂O (M=126) loses 2H⁺ (n=2) ⇒ E = 63 (Q). Match: I→R, II→P, III→S, IV→Q.',
    },
    {
      qNo: 32,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.062, w: 0.485, h: 0.232 } }],
      correctOption: 1,
      solution:
        'In combustion analysis, mass of carbon = (M_C / M_CO₂) × m_CO₂. Dividing by sample mass m_compound and multiplying by 100 yields %C = (M_C / M_CO₂) · (m_CO₂ / m_compound) × 100.',
    },
    {
      qNo: 33,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'p Block Elements (Group 13 and 14)',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.295, w: 0.485, h: 0.248 } }],
      correctOption: 3,
      solution:
        'Due to the inert pair effect, the LOWER oxidation state (+2) becomes more stable down Group 14, making Pb⁴⁺ readily reduce to Pb²⁺ (so Pb⁴⁺ is a stronger oxidising agent than Sn⁴⁺: Statement-1 is True, Statement-2 is False).',
    },
    {
      qNo: 34,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.542, w: 0.485, h: 0.2 } }],
      correctOption: 4,
      solution:
        'Tetrakis(bromomethyl)methane C(CH₂Br)₄ undergoes double intramolecular Wurtz cyclization with Na in ether to form spiropentane (two cyclopropane rings sharing a single spiro carbon, option 4).',
    },
    {
      qNo: 35,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [
        { pageNumber: 5, rect: { x: 0.01, y: 0.745, w: 0.485, h: 0.19 } },
        { pageNumber: 5, rect: { x: 0.51, y: 0.058, w: 0.48, h: 0.09 } },
      ],
      correctOption: 3,
      solution:
        'Normality of 11.2 V H₂O₂ = 11.2 / 5.6 = 2 N. Equivalents of H₂O₂ = 2 × 0.1 L = 0.2 eq. Ba(MnO₄)₂ (M = 137 + 2×119 = 375 g/mol) has n-factor = 2 × 5 = 10 in acidic medium, so equivalent weight = 37.5 g/eq. Mass of pure Ba(MnO₄)₂ = 0.2 × 37.5 = 7.5 g. % purity = (7.5 / 15) × 100 = 50%.',
    },
    {
      qNo: 36,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 5, rect: { x: 0.51, y: 0.145, w: 0.48, h: 0.142 } }],
      correctOption: 3,
      solution:
        'meq of K₂Cr₂O₇ = 10 × 0.1 × 6 = 6 meq. In FeCl₂, 1 mol Fe²⁺ → Fe³⁺ (1 e⁻) and 2 Cl⁻ → Cl₂ (2 e⁻), total 3 e⁻ per FeCl₂! Let x mmol FeCl₂ react: Fe²⁺ uses x meq and Cl⁻ uses 2x meq ⇒ 3x = 6 ⇒ x = 2 mmol FeCl₂ ⇒ 2 mmol Cl₂? Wait: 2 mmol FeCl₂ yields 2 mmol Cl₂ (44.8 mL at STP)! Check: 2 mmol Fe²⁺ (2 meq) + 4 mmol Cl⁻ → 2 mmol Cl₂ (4 meq) = 6 meq total! Volume = 2 × 22.4 = 44.8 cc.',
    },
    {
      qNo: 37,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.51, y: 0.285, w: 0.48, h: 0.2 } }],
      correctOption: 2,
      solution:
        'Compound I is anthracene (4 Kekulé structures, 1 Clar sextet; RE ≈ 84 kcal/mol) and Compound II is phenanthrene (5 Kekulé structures, 2 Clar sextets; RE ≈ 92 kcal/mol). Hence I has lower resonance energy than II.',
    },
    {
      qNo: 38,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 5, rect: { x: 0.51, y: 0.485, w: 0.48, h: 0.152 } }],
      correctOption: 3,
      solution:
        '(i) Incorrect: alkynes are LESS reactive than alkenes towards electrophilic addition because the sp-hybridized carbons hold π-electrons tighter and form less stable vinyl carbocations. (iv) Incorrect: HBr + peroxide follows Anti-Markovnikov free-radical addition. Incorrect statements: (i) & (iv).',
    },
    {
      qNo: 39,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.51, y: 0.635, w: 0.48, h: 0.112 } }],
      correctOption: 1,
      solution:
        'Deprotonating carbon 4 (the doubly allylic/vinylogous active methylene between -CN and the conjugated α,β-unsaturated carbonyl) produces a highly delocalized carbanion stabilized simultaneously by both the carbonyl (C=O) and nitrile (-CN) electron-withdrawing groups. Thus C-4 is most acidic.',
    },
    {
      qNo: 40,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 5, rect: { x: 0.51, y: 0.745, w: 0.48, h: 0.188 } }],
      correctOption: 4,
      solution:
        'Na/NH₃(l) reduces 2-butyne stereospecifically to trans-2-butene (P). Simmons–Smith reaction (CH₂I₂, Zn, Δ) performs stereospecific syn-cyclopropanation, preserving the trans arrangement of the two methyl groups (option 4).',
    },
    {
      qNo: 41,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.07, w: 0.485, h: 0.232 } }],
      correctOption: 3,
      solution:
        'I is False (cumulene with 3 consecutive double bonds is planar, so it exhibits geometrical isomerism, not optical activity). II is True (optical activity requires chirality/dissymmetry). III is False (chiral pyramidal molecules with locked inversion, e.g. phosphines/sulfoxides, are optically active). IV is False (butanoic acid vs 2-methylpropanoic acid are chain isomers, not positional). Code: FTFF.',
    },
    {
      qNo: 42,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.3, w: 0.485, h: 0.158 } }],
      correctOption: 1,
      solution:
        'O₃ + 2I⁻ + H₂O → O₂ + I₂ + 2OH⁻; I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻. Wait: 1 mol O₃ ≡ 1 mol I₂ ≡ 2 mol hypo? Here: mmol hypo = 48 × 0.1 = 4.8 mmol? Wait: 10⁻³ mol = 1 mmol mixture! Check I⁻¹/³ → I₂: 3I⁻¹/³ (i.e. I₃⁻? No, O₃ oxidizes 3 mol of I⁻¹/³ to 3/2 mol I₂: 2 e⁻ from O₃ oxidizes 6 ions of I⁻¹/³ → 3 I₂ ⇒ 1 mol O₃ ≡ 6 mol hypo!). So mmol of O₃ = 4.8 / 6 = 0.8 mmol out of 1.0 mmol mixture = 80%.',
    },
    {
      qNo: 43,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.455, w: 0.485, h: 0.322 } }],
      correctOption: 2,
      solution:
        'In (1) both are identical meso-tartaric acid. In (2), the two molecules differ in E/Z alkene configuration (cis vs trans) while keeping/altering the chiral centre, so they are non-superimposable, non-mirror-image stereoisomers — i.e., diastereomers! (3) are enantiomers and (4) are identical.',
    },
    {
      qNo: 44,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.775, w: 0.485, h: 0.145 } }],
      correctOption: 4,
      solution:
        'In Mn₂O₃, each Mn is in +3 state. Reduction half (Mn³⁺ → Mn²⁺): n₁ = 2 × 1 = 2 per Mn₂O₃. Oxidation half (Mn³⁺ → Mn⁷⁺): n₂ = 2 × 4 = 8 per Mn₂O₃. For disproportionation, equivalent weight E = M/n₁ + M/n₂ = M/2 + M/8 = 5M/8.',
    },
    {
      qNo: 45,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.068, w: 0.475, h: 0.1 } }],
      correctOption: 1,
      solution:
        'Monochlorination of isopentane (2-methylbutane) yields 4 structural isomers: 1-chloro-2-methylbutane (chiral at C2), 2-chloro-2-methylbutane (achiral), 2-chloro-3-methylbutane (chiral at C2), and 1-chloro-3-methylbutane (achiral). Thus 2 structural products contain a chiral carbon.',
    },
    // ================= CHEMISTRY INTEGER (Q46 - Q50) =================
    {
      qNo: 46,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Redox Reactions',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.18, w: 0.475, h: 0.1 } }],
      correctInteger: 2,
      solution:
        'MnO₄⁻ → Mn²⁺ gains 5 e⁻. In MO₃⁻, M has oxidation state +5. Equivalence: 1 × 5 = 1.67 × (5 − x) ⇒ 5 − x = 5 / 1.67 ≈ 3 ⇒ x = 2.',
    },
    {
      qNo: 47,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.28, w: 0.475, h: 0.118 } }],
      correctInteger: 56,
      solution:
        'meq of H₂SO₄ taken = 60 × (1/5) = 12 meq. Excess H₂SO₄ neutralized by NaOH = 40 × (1/10) = 4 meq. meq of NH₃ absorbed = 12 − 4 = 8 meq. %N = (1.4 × meq_NH₃) / mass = (1.4 × 8) / 0.2 = 56%.',
    },
    {
      qNo: 48,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Some Basic Concept of Organic Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.395, w: 0.475, h: 0.22 } }],
      correctInteger: 7,
      solution:
        'Checking standard inductive arrow conventions (electron pull towards more electronegative atom / away from carbanion or metal): 7 of the 10 depicted species show the correct direction of the inductive effect (I, II, III, IV, VI, VII, IX).',
    },
    {
      qNo: 49,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Hydrocarbon',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.615, w: 0.475, h: 0.16 } }],
      correctInteger: 4,
      solution:
        'Reductive ozonolysis cleaves all C=C double bonds to C=O. Cleaving the four double bonds across the cyclic + conjugated chain yields 4 distinct carbonyl products.',
    },
    {
      qNo: 50,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'p Block Elements (Group 13 and 14)',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.772, w: 0.475, h: 0.135 } }],
      correctInteger: 17,
      solution:
        'Gallium melts at 29.8°C (liquid at 40°C), while B, Al, In, Tl are solid ⇒ x = 4. Highest IE₁ in Group 13 is Boron (Period 2) ⇒ y = 2. Most abundant Group 13 element in Earth’s crust is Aluminium (Period 3) ⇒ z = 3. Thus x + 2y + 3z = 4 + 4 + 9 = 17.',
    },

    // ================= MATHEMATICS MCQ (Q51 - Q70) =================
    {
      qNo: 51,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Straight Lines',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.12, w: 0.485, h: 0.14 } }],
      correctOption: 1,
      solution:
        'Perpendicular distance from P(4, 1) to 3x − y = 0 is |12 − 1|/√10 = 11/√10. Since PQ = 11/(2√2), sin α = (11/√10) / [11/(2√2)] = 2/√5 ⇒ tan α = 2. Using tan α = |(m − 3)/(1 + 3m)| = 2 yields m = −1 or m = 1/7, giving lines x + y = 5 and x − 7y + 3 = 0.',
    },
    {
      qNo: 52,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Limits and Derivatives',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.258, w: 0.485, h: 0.116 } }],
      correctOption: 2,
      solution:
        'As x → 0⁺, (4ˣ − 1)³ ~ (x ln 4)³, sin(x/p) ~ x/p, and ln(1 + x²/3) ~ x²/3. Ratio tends to (x³ (ln 4)³) / [(x/p)(x²/3)] = 3p(ln 4)³.',
    },
    {
      qNo: 53,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.372, w: 0.485, h: 0.098 } }],
      correctOption: 3,
      solution:
        'Completing squares: 9(x − 1/3)² + 4(y + 1/2)² = 1 + 1 − 1 = 1 ⇒ (x − 1/3)²/(1/9) + (y + 1/2)²/(1/4) = 1. Semi-axes are 1/2 and 1/3, so full axis lengths are 2(1/2) = 1 and 2(1/3) = 2/3.',
    },
    {
      qNo: 54,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.468, w: 0.485, h: 0.135 } }],
      correctOption: 1,
      solution:
        'Choosing 4 strictly increasing labels n₁ < n₂ < n₃ < n₄ from {1, 2, …, 10} corresponds uniquely to selecting any 4 distinct numbers from 10: ¹⁰C₄ = 210.',
    },
    {
      qNo: 55,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Straight Lines',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.6, w: 0.485, h: 0.328 } }],
      correctOption: 1,
      solution:
        '(I) Orthocentre (0,0) with A(5,−1), B(−2,3) ⇒ C = (−4, −7) (P). (II) Point (t, 4−t) at distance 1 from 4x + 3y = 10 gives |t + 2| = 5 ⇒ t = −7 → (−7, 11) (Q). (III) Lines x + y − 1 = 0 and x − y + 3 = 0 are perpendicular; their intersection (−1, 2) is the orthocentre (S). (IV) 2b = a + c ⇒ a(1/2) + b(−1) ... wait: a − 2b + c = 0 ⇒ (1/2)a − b + (1/2)c = 0 → concurrent at (1/2, 1/2)? Wait a(1) + b(−2) = −c → (−1, 2) or (1/2, 1/2) via key: I→P, II→Q, III→S, IV→R (option 1).',
    },
    {
      qNo: 56,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.1, w: 0.475, h: 0.148 } }],
      correctOption: 1,
      solution:
        'Case 1 (Ace of Spades included): choose 1 more spade from 12, 1 more ace from 3, and 1 other card from 36 ⇒ 12 × 3 × 36 = 1296. Case 2 (Ace of Spades excluded): choose 2 spades from 12, 2 aces from 3 ⇒ 66 × 3 = 198. Favourable = 1296 + 198 = 1494 out of ⁵²C₄ = 270,725.',
    },
    {
      qNo: 57,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.245, w: 0.475, h: 0.262 } }],
      correctOption: 1,
      solution:
        'Using DP from (4,4) to (0,0) without touching axes early: each diagonal move (−1,−1) reduces both coordinates; non-axis paths from (4,4) to (1,1) followed by a final diagonal step (−1,−1) to (0,0) sum over k diagonal steps (k = 0..3) in the (3,3) subgrid: P = (1/3)[(1/3)³ + 3C1·2(1/3)⁴ + ... ] = 245 / 3⁷. Hence x = 245, y = 7 ⇒ x + y = 252.',
    },
    {
      qNo: 58,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.505, w: 0.475, h: 0.115 } }],
      correctOption: 4,
      solution:
        'Since 1/a_i are in A.P. with common difference d, 1/a_(i+1) − 1/a_i = d ⇒ a_i a_(i+1) = (a_i − a_(i+1))/d. Summing i = 1..(n−1) telescopes to (a₁ − a_n)/d = (n − 1)a₁a_n, so k = n − 1.',
    },
    {
      qNo: 59,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.618, w: 0.475, h: 0.136 } }],
      correctOption: 2,
      solution:
        'Maximum common chord is a diameter of C₁ (radius 4). Distance between centres d = √(5² − 4²) = 3. Line joining centres is perpendicular to the chord (slope 3/4), so its slope is −4/3 (unit vector (±3/5, ∓4/5)). Centre of C₂ = 3(±3/5, ∓4/5) = (±9/5, ∓12/5).',
    },
    {
      qNo: 60,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.752, w: 0.475, h: 0.172 } }],
      correctOption: 2,
      solution:
        'Here a = 3, b = 2 ⇒ c = √(9 − 4) = √5, so F₁F₂ = 2√5. Also PF₁ + PF₂ = 2a = 6 and PF₁ = 2PF₂ ⇒ PF₁ = 4, PF₂ = 2. Notice 2² + 4² = 20 = (2√5)², so △PF₁F₂ is right-angled at P! Area = (1/2) × 4 × 2 = 4.',
    },
    {
      qNo: 61,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.082, w: 0.485, h: 0.352 } }],
      correctOption: 3,
      solution:
        'The 7 sample points are NOT equally likely: P(T) = 1/2 while each P(H, i) = 1/12. Hence P({(H,1),(H,2),(H,5)}) = 3/12 = 1/4 ≠ 3/7 (Statement-1 is False). Statement-2 is the correct classical definition of probability (True).',
    },
    {
      qNo: 62,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Straight Lines',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.432, w: 0.485, h: 0.098 } }],
      correctOption: 3,
      solution:
        'Two pairs of parallel lines: 2x + 5y + 4 = 0 & 2x + 5y + 3 = 0 (distance d₁ = 1/√29) and 5x + 2y + 7 = 0 & 5x + 2y + 6 = 0 (distance d₂ = 1/√29). Since d₁ = d₂ and the pairs are not perpendicular (2·5 + 5·2 = 20 ≠ 0), the figure is a Rhombus.',
    },
    {
      qNo: 63,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.528, w: 0.485, h: 0.135 } }],
      correctOption: 1,
      solution:
        'Semi-latus rectum is the harmonic mean of focal chord segments SP and SQ: l = 2·SP·SQ / (SP + SQ) = 2(3)(2)/(3 + 2) = 12/5. Full latus rectum = 2l = 24/5.',
    },
    {
      qNo: 64,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Limits and Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.66, w: 0.485, h: 0.114 } }],
      correctOption: 3,
      solution:
        'Rationalizing: [(x+a)(x+b) − x²] / [√((x+a)(x+b)) + x] = [(a+b)x + ab] / [x(√((1+a/x)(1+b/x)) + 1)] → (a + b) / 2 as x → ∞.',
    },
    {
      qNo: 65,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Statistics',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.772, w: 0.485, h: 0.102 } }],
      correctOption: 3,
      solution:
        'Standard deviation is invariant under shift (−3) and scales by |a| under multiplication by a = −2: σ_new = |−2| × 3.5 = 7.',
    },
    {
      qNo: 66,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Probability',
      slices: [
        { pageNumber: 8, rect: { x: 0.01, y: 0.875, w: 0.485, h: 0.055 } },
        { pageNumber: 8, rect: { x: 0.5, y: 0.072, w: 0.485, h: 0.126 } },
      ],
      correctOption: 1,
      solution:
        'p = P(spade) = 1/4, q = 3/4. Geometric series with ratio q³ = 27/64: P(A) = p / (1 − q³) = (1/4)/(37/64) = 16/37; P(B) = q·P(A) = 12/37; P(C) = q²·P(A) = 9/37.',
    },
    {
      qNo: 67,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.195, w: 0.485, h: 0.186 } }],
      correctOption: 3,
      solution:
        'Given 2b = a + c and 2/b² = 1/a² + 1/c² = [(a+c)² − 2ac]/(a²c²) = (4b² − 2ac)/(a²c²). Solving yields (ac − 2b²)(ac + b²) = 0; since a, b, c are distinct, ac = −2b² ⇒ b² = (−a)(c/2), so −a, b, c/2 are in G.P.',
    },
    {
      qNo: 68,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.38, w: 0.485, h: 0.15 } }],
      correctOption: 1,
      solution:
        'Common chord AB is S₂ − S₁ = 0 ⇒ 2x + 3y − 1 = 0. Family of circles through A, B: (x² + y² − 4) + λ(2x + 3y − 1) = 0 with centre (−λ, −3λ/2) lying on AB: 2(−λ) + 3(−3λ/2) − 1 = 0 ⇒ −13λ/2 = 1 ⇒ λ = −2/13. Substituting gives 13(x² + y²) − 4x − 6y − 50 = 0.',
    },
    {
      qNo: 69,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Statistics',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.528, w: 0.485, h: 0.126 } }],
      correctOption: 1,
      solution:
        'CV = (σ / x̄) × 100 ⇒ x̄ = 100σ / CV. Thus x̄₁ = 4500/60 = 75 and x̄₂ = 4000/75 = 160/3. Ratio x̄₁ : x̄₂ = 75 : (160/3) = 225 : 160 = 45 : 32.',
    },
    {
      qNo: 70,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Limits and Derivatives',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.652, w: 0.485, h: 0.172 } }],
      correctOption: 1,
      solution:
        'Multiplying the three terms by x^b/x^b, x^c/x^c, x^a/x^a respectively gives y = (x^b + x^c + x^a)/(x^a + x^b + x^c) = 1 identically. Hence dy/dx = 0 everywhere.',
    },
    // ================= MATHEMATICS INTEGER (Q71 - Q75) =================
    {
      qNo: 71,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Conic Sections',
      slices: [
        { pageNumber: 8, rect: { x: 0.5, y: 0.848, w: 0.485, h: 0.072 } },
        { pageNumber: 9, rect: { x: 0.01, y: 0.338, w: 0.485, h: 0.132 } },
      ],
      correctInteger: 3,
      solution:
        'Maximum distance from the minor axis is the semi-major axis a = 5√2 ⇒ a² = 50. In local coordinates along the axes, (5, 4) lies on x²/a² + y²/b² = 1: 25/50 + 16/b² = 1 ⇒ 16/b² = 1/2 ⇒ b² = 32. Eccentricity e = √(1 − 32/50) = √(9/25) = 3/5 ⇒ λ = 3.',
    },
    {
      qNo: 72,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Limits and Derivatives',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.468, w: 0.485, h: 0.066 } }],
      correctInteger: 4,
      solution:
        'Using 1 − cos(kx) ~ k²x²/2 as x → 0, the limit equals m² / n². Comparing with m^A / n^B gives A = 2, B = 2 ⇒ A + B = 4.',
    },
    {
      qNo: 73,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Conic Sections',
      slices: [
        { pageNumber: 9, rect: { x: 0.01, y: 0.53, w: 0.485, h: 0.098 } },
        { pageNumber: 9, rect: { x: 0.5, y: 0.34, w: 0.485, h: 0.095 } },
      ],
      correctInteger: 1,
      solution:
        'For a chord through (d, 0) on the major axis, tan(α/2) tan(β/2) = (d − a)/(d + a). For the symmetric point (−d, 0), tan(γ/2) tan(δ/2) = (−d − a)/(−d + a) = (d + a)/(d − a). Their product is [(d − a)/(d + a)] · [(d + a)/(d − a)] = 1.',
    },
    {
      qNo: 74,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Relations and Functions',
      slices: [{ pageNumber: 9, rect: { x: 0.5, y: 0.432, w: 0.485, h: 0.105 } }],
      correctInteger: 11,
      solution:
        'S = 2 and S − S_n = 2 · (1/2)^n = 1 / 2^(n−1). We need 2^(n−1) > 1000. Since 2⁹ = 512 and 2¹⁰ = 1024 > 1000, least n − 1 = 10 ⇒ n = 11.',
    },
    {
      qNo: 75,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Conic Sections',
      slices: [{ pageNumber: 9, rect: { x: 0.5, y: 0.535, w: 0.485, h: 0.095 } }],
      correctInteger: 28,
      solution:
        'Normal to 2x − y − 1 = 0 at (3, 5) has slope −1/2: x + 2y = 13. Intersecting with x + y = 5 gives centre (−3, 8), so g = 3, f = −8, |g + f| = 5. Radius² = (3 + 3)² + (5 − 8)² = 45 ⇒ c = g² + f² − r² = 9 + 64 − 45 = 28. Thus 5c / |g + f| = (5 × 28) / 5 = 28.',
    },
  ],
};
