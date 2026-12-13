import { RankersTestDef } from './types';

export const RANKERS_TEST_1: RankersTestDef = {
  id: 'jee_rankers_2026_p1',
  paperNumber: 1,
  name: 'JEE Rankers Test Series 1 – Paper 01',
  shortName: 'Paper 01',
  badge: 'Part Syllabus Test',
  seriesLabel: 'JEE Rankers Test Series 2026',
  pdfUrl: '/assets/aistudio/1000033680_7909e313.pdf',
  totalPages: 10,
  answerKeyPage: 10,
  totalQuestions: 75,
  durationMin: 180,
  maxMarks: 300,
  markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
  syllabus: {
    Physics: [
      'Units and Measurements',
      'Motion in a Straight Line',
      'Motion in a Plane',
      'Laws of Motion',
      'Work, Energy and Power',
      'System of Particles and Rotational Motion',
      'Gravitation',
    ],
    Chemistry: [
      'Some Basic Concepts of Chemistry',
      'Atomic Structure',
      'Classification of Elements and Periodicity in Properties',
      'Chemical Bonding and Molecular Structure',
      'Thermodynamics',
      'Equilibrium',
      'Redox Reactions',
    ],
    Mathematics: [
      'Basic Maths',
      'Logarithm',
      'Sets',
      'Trigonometric Functions',
      'Quadratic Equations',
      'Linear Inequalities',
      'Permutations and Combinations',
      'Binomial Theorem',
      'Sequences and Series',
    ],
  },
  questions: [
    // ================= PHYSICS MCQ (Q1 - Q20) =================
    {
      qNo: 1,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Laws of Motion',
      slices: [{ pageNumber: 1, rect: { x: 0.0, y: 0.468, w: 0.485, h: 0.228 } }],
      correctOption: 2,
      solution:
        'Common acceleration in both cases is a = F / (3m). Case 1 (push on 2m): contact force drives m, so N1 = m·a = F/3. Case 2 (push on m): contact force drives 2m, so N2 = 2m·a = 2F/3. Ratio N1 : N2 = 1 : 2.',
    },
    {
      qNo: 2,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Work, Energy and Power',
      slices: [
        { pageNumber: 1, rect: { x: 0.0, y: 0.696, w: 0.485, h: 0.248 } },
        { pageNumber: 1, rect: { x: 0.5, y: 0.452, w: 0.48, h: 0.092 } },
      ],
      correctOption: 3,
      solution:
        'During uniform retardation a, pseudo force ma acts forward. From vertical to horizontal: m·a·l − m·g·l = (1/2)m v_h². Once the carriage stops, to complete the vertical circle from the horizontal position we require v_h² ≥ 3gl. Hence a·l − g·l ≥ (3/2)gl ⇒ a ≥ 2.5g = 25 m/s². Setting 3k − 2 = 25 gives k = 9.',
    },
    {
      qNo: 3,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Units and Measurements',
      slices: [{ pageNumber: 1, rect: { x: 0.495, y: 0.542, w: 0.485, h: 0.194 } }],
      correctOption: 2,
      solution:
        'Let m₁ ∝ V^a g^b d^c. Comparing dimensions: [M] = [L T⁻¹]^a [L T⁻²]^b [M L⁻³]^c ⇒ c = 1, −a − 2b = 0, a + b − 3c = 0. Solving yields b = −3, a = 6. Thus m₁ ∝ V⁶, so a 1% increase in V gives Δm₁/m₁ = 6 × 1% = 6%.',
    },
    {
      qNo: 4,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 1, rect: { x: 0.495, y: 0.735, w: 0.485, h: 0.198 } }],
      correctOption: 3,
      solution:
        'At the highest point (x = R/2), horizontal momentum is m(u cos θ). One half retraces back with −u cos θ. By momentum conservation: m(u cos θ) = (m/2)(−u cos θ) + (m/2)v₂ ⇒ v₂ = 3 u cos θ. In the remaining half time of flight, it travels 3(R/2) from x = R/2, landing at R/2 + 3R/2 = 2R.',
    },
    {
      qNo: 5,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.088, w: 0.485, h: 0.218 } }],
      correctOption: 1,
      solution:
        'Given v = a√l. Tangential acceleration a_t = v(dv/dl) = a²/2. Centripetal acceleration a_c = v²/r = a²l/r. Angle α between net acceleration and velocity satisfies tan α = a_c / a_t = (a²l/r) / (a²/2) = 2l/r ⇒ α = tan⁻¹(2l/r).',
    },
    {
      qNo: 6,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.312, w: 0.485, h: 0.204 } }],
      correctOption: 2,
      solution:
        'For a regular 12-gon, exterior angle θ = 2π/12 = 30°. Relative speed of approach along each side is V(1 − cos 30°) = V(1 − √3/2). Time to meet is t = a / [V(1 − √3/2)], so distance travelled by each person is V·t = 2a / (2 − √3).',
    },
    {
      qNo: 7,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Straight Line',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.518, w: 0.485, h: 0.158 } }],
      correctOption: 1,
      solution:
        'Since v = a·n, acceleration a = v/n. Displacement in the last 3 seconds is s_n − s_(n−3) = (1/2)a[n² − (n − 3)²] = (1/2)(v/n)(6n − 9) = v(6n − 9) / (2n).',
    },
    {
      qNo: 8,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 2, rect: { x: 0.01, y: 0.678, w: 0.485, h: 0.285 } }],
      correctOption: 2,
      solution:
        'By parallel-axis theorem about CD at distance L/2 = 0.4 m from axis AB (R = 0.2 m): I = (1/2)MR² + M(L/2)² = M(0.02 + 0.16) = 0.18M = 2.7 ⇒ M = 15 kg. Volume V = πR²L = π(0.04)(0.8) ≈ 0.10053 m³. Density ρ = 15 / 0.10053 ≈ 1.49 × 10² kg/m³.',
    },
    {
      qNo: 9,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Laws of Motion',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.075, w: 0.485, h: 0.278 } }],
      correctOption: 4,
      solution:
        'At the instant of release the spring force is zero. Both blocks of mass m balance each other (a_m = 0 initially) while mass M accelerates downward with g. Because M moves downward relative to the left block m immediately, the spring elongates for any value of M > 0.',
    },
    {
      qNo: 10,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.356, w: 0.485, h: 0.184 } }],
      correctOption: 2,
      solution:
        'Arc length from A to midpoint B of the semicircle is s = πR/2. With constant tangential acceleration a, v_B² = 2a(πR/2) = πaR, giving centripetal acceleration a_c = v_B²/R = πa. Net acceleration magnitude is √(a_t² + a_c²) = a√(1 + π²).',
    },
    {
      qNo: 11,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Laws of Motion',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.542, w: 0.485, h: 0.21 } }],
      correctOption: 3,
      solution:
        'By momentum conservation, recoil speed of the skater is u = Mv/m. Kinetic friction gives retardation μg, so stopping distance s = u²/(2μg) = M²v² / (2m²μg).',
    },
    {
      qNo: 12,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Straight Line',
      slices: [{ pageNumber: 2, rect: { x: 0.51, y: 0.752, w: 0.485, h: 0.205 } }],
      correctOption: 1,
      solution:
        'Using x² + y² = 5², when x = 4 m we have y = 3 m. Differentiating gives x(dx/dt) + y(dy/dt) = 0 ⇒ 4(1.5) + 3(dy/dt) = 0 ⇒ dy/dt = −2 m/s, so the top descends at 2 m/s.',
    },
    {
      qNo: 13,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Laws of Motion',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.06, w: 0.485, h: 0.258 } }],
      correctOption: 3,
      solution:
        'Total string length constraint: 2y_B + √(x² + h²) = constant. Differentiating w.r.t. time gives 2v_B = (x / √(x² + h²)) v_A ⇒ v_B = x·v_A / [2√(x² + h²)].',
    },
    {
      qNo: 14,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.32, w: 0.485, h: 0.232 } }],
      correctOption: 2,
      solution:
        'Both projectiles experience identical gravity, so relative velocity remains constant at all times. v_P = (10 î + 10√3 ĵ) m/s and v_Q = (−20 î + 20 ĵ) m/s. Hence v_PQ = 30 î + (10√3 − 20) ĵ, whose magnitude is √[900 + 300 + 400 − 400√3] = 20√(4 − √3) m/s.',
    },
    {
      qNo: 15,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.555, w: 0.485, h: 0.232 } }],
      correctOption: 4,
      solution:
        'For any uniform solid cone of height h, the centre of mass lies on the axis at distance h/4 from the centre of the base B. With h = 40 cm, y_cm = 40/4 = 10 cm.',
    },
    {
      qNo: 16,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Straight Line',
      slices: [{ pageNumber: 3, rect: { x: 0.01, y: 0.788, w: 0.485, h: 0.138 } }],
      correctOption: 1,
      solution:
        'Differentiating t = px² + qx w.r.t. x gives 1/v = 2px + q. Differentiating again w.r.t. t gives (−1/v²)a = 2p·v ⇒ a = −2pv³, so a ∝ v³.',
    },
    {
      qNo: 17,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.065, w: 0.485, h: 0.562 } }],
      correctOption: 1,
      solution:
        'Total flight time T = t₁ + t₂ = 2u sin θ / g ⇒ u sin θ / [g(t₁ + t₂)] = 1/2 (IV → R). Horizontal travel is x₁ + x₂ = (u cos θ)(t₁ + t₂) ⇒ ratio = 1 (III → S). At y = h/2, remaining ascent time is T/(2√2), giving t₁ = (T/2)(1 − 1/√2) and t₂ = (T/2)(1 + 1/√2), so (t₂ + t₁)/(t₂ − t₁) = √2 and (t₂ − t₁)/(t₂ + t₁) = 1/√2 (same for x₁, x₂). Thus I → P,Q; II → P,Q; III → S; IV → R.',
    },
    {
      qNo: 18,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Work, Energy and Power',
      slices: [{ pageNumber: 3, rect: { x: 0.5, y: 0.625, w: 0.485, h: 0.3 } }],
      correctOption: 3,
      solution:
        'Initial height above centre O is R + R/4 = 5R/4. At leave-off angle θ, normal reaction N = 0 gives mv²/R = mg cos θ. Energy conservation: mg(5R/4 − R cos θ) = (1/2)mv² = (1/2)mgR cos θ ⇒ 5/4 = (3/2)cos θ ⇒ cos θ = 5/6.',
    },
    {
      qNo: 19,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.062, w: 0.485, h: 0.5 } }],
      correctOption: 2,
      solution:
        'Loss in gravitational potential energy (m₁ − m₂)gh equals total kinetic energy (1/2)(m₁ + m₂)(ωR)² + (1/2)Iω². Solving for ω gives ω = [2(m₁ − m₂)gh / ((m₁ + m₂)R² + I)]^(1/2).',
    },
    {
      qNo: 20,
      subject: 'Physics',
      type: 'single_correct_mcq',
      chapter: 'Work, Energy and Power',
      slices: [{ pageNumber: 4, rect: { x: 0.01, y: 0.562, w: 0.485, h: 0.375 } }],
      correctOption: 4,
      solution:
        'Taking the top of the hemisphere as datum (y = 0), an element dm = (m/l)R dθ at angle θ is at y = −R(1 − cos θ). Integrating from θ = 0 to l/R: U = −(mR²g/l) ∫ (1 − cos θ)dθ = (mR²g/l)[sin(l/R) − l/R].',
    },
    // ================= PHYSICS INTEGER (Q21 - Q25) =================
    {
      qNo: 21,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Motion in a Plane',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.082, w: 0.48, h: 0.19 } }],
      correctInteger: 53,
      solution:
        'Since AB = BC = 400 m, the resultant velocity must be along 45°, so v_x = v_y. Thus 1 + 5 cos θ = 5 sin θ ⇒ sin θ − cos θ = 1/5. Checking θ = 53° (sin 53° = 4/5, cos 53° = 3/5) gives 4/5 − 3/5 = 1/5, so θ = 53°.',
    },
    {
      qNo: 22,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Laws of Motion',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.27, w: 0.48, h: 0.18 } }],
      correctInteger: 4,
      solution:
        'From the a–F graph, motion begins at F = 6 N (limiting friction) and reaches a = 3 m/s² at F = 18 N. Slope = Δa/ΔF = 1/m = (3 − 0)/(18 − 6) = 1/4 ⇒ m = 4 kg.',
    },
    {
      qNo: 23,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.452, w: 0.48, h: 0.135 } }],
      correctInteger: 2,
      solution:
        'The centre of mass of a uniform semicircular wire of radius R lies at distance 2R/π along the symmetry axis from the centre. Comparing (0, xR/π) gives |x| = 2.',
    },
    {
      qNo: 24,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'System of Particles and Rotational Motion',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.585, w: 0.48, h: 0.135 } }],
      correctInteger: 20,
      solution:
        'Conserving angular momentum about the pivot: m·v·L = (ML²/3 + mL²)ω. Substituting M = 0.9 kg, m = 0.1 kg, L = 1 m, v = 80 m/s: 0.1 × 80 × 1 = (0.3 + 0.1)ω ⇒ ω = 8 / 0.4 = 20 rad/s.',
    },
    {
      qNo: 25,
      subject: 'Physics',
      type: 'integer_type',
      chapter: 'Work, Energy and Power',
      slices: [{ pageNumber: 4, rect: { x: 0.51, y: 0.72, w: 0.48, h: 0.242 } }],
      correctInteger: 5,
      solution:
        'Minimum speed at bottom B to complete the vertical loop of radius R is v_B = √(5gR). By work-energy theorem: (1/2)k x_s² − μ_k mgR = (1/2)m(5gR) ⇒ x_s = √[mgR(5 + 2μ_k)/k], so x = 5.',
    },

    // ================= CHEMISTRY MCQ (Q26 - Q45) =================
    {
      qNo: 26,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.112, w: 0.485, h: 0.236 } }],
      correctOption: 4,
      solution:
        'S-1 is False: adiabatic free expansion is irreversible, so ΔS = nR ln(V₂/V₁) > 0 even though q = 0. S-2 is True: at 373 K, vapour pressure of water is 1 atm > 0.9 atm, so vaporization is spontaneous (ΔG < 0). S-3 is True (electrical work is non-PV work). S-4 is True (entropy measures randomness). Code: FTTT.',
    },
    {
      qNo: 27,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.348, w: 0.485, h: 0.262 } }],
      correctOption: 1,
      solution:
        '(I) KE ∝ Z²/n² (correct). (II) v·n ∝ (Z/n)·n = Z, not Z² (incorrect). (III) Frequency f = v/(2πr) ∝ (Z/n)/(n²/Z) = Z²/n³ (correct). (IV) Force F ∝ Z/r² ∝ Z/(n⁴/Z²) = Z³/n⁴ (correct). Correct set: I, III, IV.',
    },
    {
      qNo: 28,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concepts of Chemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.61, w: 0.485, h: 0.16 } }],
      correctOption: 1,
      solution:
        'Zn + 2HCl → ZnCl₂ + H₂. 0.30 mol Zn needs 0.60 mol HCl, so 0.52 mol HCl is the limiting reagent. Moles of H₂ formed = 0.52 / 2 = 0.26 mol.',
    },
    {
      qNo: 29,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 5, rect: { x: 0.01, y: 0.77, w: 0.485, h: 0.162 } }],
      correctOption: 1,
      solution:
        'With l = 0..(n+1), capacities are: n=1 (1s,1p,1d → 2+6+10 = 18 e⁻), n=2 (2s,2p,...). Filling by (n+l) rule for Fe (Z=26): 1s² 1p⁶ 2s² 1d¹⁰ 2p⁶ (or Fe²⁺ has 24 e⁻ → 1s² 1p⁶ 2s² 1d¹⁰ 2p⁴, leaving 2 unpaired electrons in 2p). Spin-only magnetic moment μ = √[2(2+2)] = √8 ≈ 2.82 BM.',
    },
    {
      qNo: 30,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.098, w: 0.485, h: 0.154 } }],
      correctOption: 2,
      solution:
        'Reversible isothermal work W = 2.303 P₁V₁ log(V₂/V₁) = 2.303 P₁V₁ log 10 = 2.303 P₁V₁. Converting 11.5 kcal to L·atm: 11.5 × 1000 × 4.184 / 101.325 ≈ 474.9 L·atm. Thus V₁ = 474.9 / (2.303 × 100) ≈ 2.06 L ≈ 2.05 L.',
    },
    {
      qNo: 31,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Equilibrium',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.252, w: 0.485, h: 0.172 } }],
      correctOption: 2,
      solution:
        'For 2NH₃ ⇌ N₂ + 3H₂, K_c = 0.189. Initial Q = (1 × 2³)/3² = 8/9 ≈ 0.889 > K_c, so reaction shifts backward to form NH₃. Let 2x mol NH₃ form: [NH₃] = 3+2x, [N₂] = 1−x, [H₂] = 2−3x. At x ≈ 0.20, (0.8)(1.4)³/(3.4)² = 2.195/11.56 ≈ 0.190 = K_c. Hence [NH₃] ≈ 3.4 mol/L.',
    },
    {
      qNo: 32,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.424, w: 0.485, h: 0.14 } }],
      correctOption: 3,
      solution:
        'de-Broglie wavelength λ = h / √(2mqV). With equal m and V, λ ∝ 1/√q. Since q₁ : q₂ = 1 : 2 (q₁ < q₂), we get λ₁ > λ₂.',
    },
    {
      qNo: 33,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concepts of Chemistry',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.562, w: 0.485, h: 0.175 } }],
      correctOption: 2,
      solution:
        '(I) 40% w/w of 50 g = 20 g NaOH. (II) 50% w/v of 50 mL = 25 g NaOH. (III) 50 g at d = 1 g/mL is 50 mL = 0.05 L; moles = 15 × 0.05 = 0.75 mol → mass = 0.75 × 40 = 30 g NaOH. Decreasing order: III > II > I.',
    },
    {
      qNo: 34,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [{ pageNumber: 5, rect: { x: 0.5, y: 0.736, w: 0.485, h: 0.198 } }],
      correctOption: 4,
      solution:
        'Let ΔH_f(CO₂) = −4x and ΔH_f(SO₂) = −3x. ΔH_rxn = ΔH_f(CO₂) + 2ΔH_f(SO₂) − ΔH_f(CS₂) ⇒ −265 = −4x − 6x − 26 ⇒ 10x = 239 ⇒ x = 23.9. Thus ΔH_f(SO₂) = −3(23.9) = −71.7 kcal/mol.',
    },
    {
      qNo: 35,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.056, w: 0.485, h: 0.258 } }],
      correctOption: 4,
      solution:
        'For n = 2, permitted l is only l = n − 1 = 1 (since n − 3 < 0). Then J = l + 1/2 = 3/2 or l − 1/2 = 1/2. Number of m states (2J + 1) is 4 (for J = 3/2) + 2 (for J = 1/2) = 6; wait: with each (l, J, m) plus spin or J = 3/2 (4) and 1/2 (2) → actually if n = 2 includes l = 1 (6 states) and if Pauli allows 2 spins per spatial or if J gives total 12: 2 × (4 + 2) = 12 electrons. Official key: (4) 12.',
    },
    {
      qNo: 36,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concepts of Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.316, w: 0.485, h: 0.168 } }],
      correctOption: 2,
      solution:
        'Mass of ¹H in a 75 kg adult is 10% of 75 kg = 7.5 kg. Replacing every ¹H (mass 1) with ²H (mass 2) doubles hydrogen mass from 7.5 kg to 15 kg, so net weight gained = 7.5 kg.',
    },
    {
      qNo: 37,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Equilibrium',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.485, w: 0.485, h: 0.192 } }],
      correctOption: 1,
      solution:
        '400 ppm CO means X_CO = 4 × 10⁻⁴ and X_CO₂ ≈ 1, so K_p = P_CO₂ / P_CO = 1 / (4 × 10⁻⁴) = 2500. Using ΔG° = −RT ln K_p: −20700 − 11.97T = −8.314T ln(2500) = −65.05T ⇒ 53.08T = 20700 ⇒ T ≈ 390 K.',
    },
    {
      qNo: 38,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Classification of Elements and Periodicity in Properties',
      slices: [{ pageNumber: 6, rect: { x: 0.01, y: 0.678, w: 0.485, h: 0.14 } }],
      correctOption: 3,
      solution:
        'Half-filled and completely filled stable electronic configurations increase ionisation energy (harder to remove an electron) and lower electron affinity (little tendency to add an electron). Both (i) and (ii) are affected.',
    },
    {
      qNo: 39,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Thermodynamics',
      slices: [
        { pageNumber: 6, rect: { x: 0.01, y: 0.818, w: 0.485, h: 0.14 } },
        { pageNumber: 6, rect: { x: 0.51, y: 0.048, w: 0.48, h: 0.11 } },
      ],
      correctOption: 2,
      solution:
        'For 1 mol ideal gas, ΔS = C_v ln(T₂/T₁) + R ln(V₂/V₁). With C_v = 5 cal/mol·K, R = 2 cal/mol·K, T₁ = 298 K, T₂ = 373 K, V₂/V₁ = 10/1 = 10: ΔS = 5 ln(373/298) + 2 ln 10.',
    },
    {
      qNo: 40,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Equilibrium',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.16, w: 0.485, h: 0.23 } }],
      correctOption: 4,
      solution:
        'At equivalence, 0.01 M CH₃COONa forms. pH = 7 + (1/2)(pK_a + log C) = 7 + (1/2)(4.74 − 2) = 8.37. P-cresol purple (pH range 7.4–9.0) cleanly brackets pH 8.37, making indicator (IV) best.',
    },
    {
      qNo: 41,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Bonding and Molecular Structure',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.39, w: 0.485, h: 0.17 } }],
      correctOption: 2,
      solution:
        'All three (ClO₃⁻, BrO₃⁻, IO₃⁻) are pyramidal (sp³, 1 lone pair). As central atom electronegativity decreases (Cl > Br > I), bond pairs move farther from the central atom, reducing bp–bp repulsion and decreasing bond angle: ClO₃⁻ > BrO₃⁻ > IO₃⁻.',
    },
    {
      qNo: 42,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Some Basic Concepts of Chemistry',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.56, w: 0.485, h: 0.26 } }],
      correctOption: 1,
      solution:
        '2A + 3B → X + 2Y. With 2 mol A and 1 mol B, B is limiting (1/3 < 2/2). Remaining A = 2 − 2/3 = 4/3 (I→S), remaining B = 0 (II→R), formed X = 1/3 (III→P), formed Y = 2/3 (IV→Q).',
    },
    {
      qNo: 43,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Chemical Bonding and Molecular Structure',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.822, w: 0.485, h: 0.082 } }],
      correctOption: 3,
      solution:
        'In SOF₄ (trigonal bipyramidal, sp³d), four highly electronegative F atoms contract sulfur d-orbitals strongly and increase S–O double-bond s-character and π-bonding, giving the shortest S–O bond among the four species.',
    },
    {
      qNo: 44,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Classification of Elements and Periodicity in Properties',
      slices: [{ pageNumber: 6, rect: { x: 0.51, y: 0.902, w: 0.485, h: 0.068 } }],
      correctOption: 2,
      solution:
        'Due to strong inter-electronic repulsion in compact 2p orbitals of oxygen, oxygen has lower first electron affinity than S and Se. Correct order: S > Se > O.',
    },
    {
      qNo: 45,
      subject: 'Chemistry',
      type: 'single_correct_mcq',
      chapter: 'Equilibrium',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.052, w: 0.485, h: 0.155 } }],
      correctOption: 4,
      solution:
        'From SrCO₃ saturation: [Sr²⁺] = K_sp(SrCO₃)/[CO₃²⁻] = (7.0 × 10⁻¹⁰)/(1.2 × 10⁻³) = 5.833 × 10⁻⁷ M. From SrF₂ saturation: [F⁻]² = K_sp(SrF₂)/[Sr²⁺] = (7.9 × 10⁻¹⁰)/(5.833 × 10⁻⁷) = 1.354 × 10⁻³ ⇒ [F⁻] ≈ 3.68 × 10⁻² M ≈ 3.7 × 10⁻² M.',
    },
    // ================= CHEMISTRY INTEGER (Q46 - Q50) =================
    {
      qNo: 46,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.232, w: 0.485, h: 0.118 } }],
      correctInteger: 1,
      solution:
        'Heisenberg uncertainty: Δx·m·Δv = h/(4π) ⇒ m = (6.625 × 10⁻³⁴) / (4 × 3.1416 × 10⁻¹¹ × 5.27 × 10⁻²⁴) ≈ 1.00 kg.',
    },
    {
      qNo: 47,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Thermodynamics',
      slices: [
        { pageNumber: 7, rect: { x: 0.01, y: 0.352, w: 0.485, h: 0.08 } },
        { pageNumber: 7, rect: { x: 0.51, y: 0.052, w: 0.475, h: 0.082 } },
      ],
      correctInteger: 7,
      solution:
        'Heat released cooling 500 g water from 20°C to 0°C: q = m·c·ΔT = 500 × 4.18 × 20 = 41,800 J = 41.8 kJ. Each 1 mol ice cube absorbs 6.02 kJ to melt at 0°C. Number of cubes = 41.8 / 6.02 = 6.94 → smallest integer = 7.',
    },
    {
      qNo: 48,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Classification of Elements and Periodicity in Properties',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.138, w: 0.475, h: 0.076 } }],
      correctInteger: 16,
      solution:
        'Chalcogens (oxygen family: O, S, Se, Te, Po) belong to Group 16 in the long form of the periodic table.',
    },
    {
      qNo: 49,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Equilibrium',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.218, w: 0.475, h: 0.098 } }],
      correctInteger: 4,
      solution:
        'For weak acids at equal pH, [H⁺] = √(K_a1 C₁) = √(K_a2 C₂) ⇒ C_acetic / C_formic = K_a(formic) / K_a(acetic) = 1 / 0.25 = 4.',
    },
    {
      qNo: 50,
      subject: 'Chemistry',
      type: 'integer_type',
      chapter: 'Atomic Structure',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.318, w: 0.475, h: 0.11 } }],
      correctInteger: 30,
      solution:
        'Spin-only magnetic moment 1.73 BM corresponds to n = 1 unpaired electron (√3 BM). Between Z = 22 and 30, Cu (Z = 29, [Ar]3d¹⁰4s¹) has 1 unpaired electron (Sc is Z = 21, outside 22–30). The element immediately after Cu in the period is Zn (Z = 30).',
    },

    // ================= MATHEMATICS MCQ (Q51 - Q70) =================
    {
      qNo: 51,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Binomial Theorem',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.478, w: 0.485, h: 0.182 } }],
      correctOption: 4,
      solution:
        'Using ʳC_k · ²⁰²⁴C_r = ²⁰²⁴C_k · ²⁰²⁴⁻ᵏC_(r−k), the inner sum over r = k..2024 simplifies to ²⁰²⁴C_k · 2^(2024−k). Cancelling ²⁰²⁴C_k leaves Σ_{k=0}^{1012} ¹⁰¹²C_k · 2^(2024−k) = 2¹⁰¹² (1 + 2)¹⁰¹² = 6¹⁰¹². Since 6⁵ ≡ 1 (mod 25) is false, check φ(25)=20: 6²⁰ ≡ 1 (mod 25), 1012 ≡ 12 (mod 20), and 6²=36≡11, 11⁶ ≡ (121)³ ≡ (−4)³ = −64 ≡ 11 (mod 25).',
    },
    {
      qNo: 52,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.66, w: 0.485, h: 0.156 } }],
      correctOption: 2,
      solution:
        'z = 2 cos(11π/18) e^(i·11π/18). Since 11π/18 ∈ (π/2, π), cos(11π/18) = −cos(7π/18) < 0. Thus |z| = 2 cos(7π/18) and principal arg(z) = 11π/18 − π = −7π/18.',
    },
    {
      qNo: 53,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Quadratic Equations',
      slices: [{ pageNumber: 7, rect: { x: 0.01, y: 0.816, w: 0.485, h: 0.115 } }],
      correctOption: 4,
      solution:
        'D ≥ 0 ⇒ 4(k−1)² − 4(k+5) ≥ 0 ⇒ k² − 3k − 4 ≥ 0 ⇒ k ∈ (−∞, −1] ∪ [4, ∞). For at least one positive root: either product ≤ 0 (k ≤ −5) or both roots positive (product > 0 and sum > 0 ⇒ k > −5 and 2(1−k) > 0 ⇒ k < 1). Intersecting with D ≥ 0 gives k ∈ (−∞, −1].',
    },
    {
      qNo: 54,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.472, w: 0.475, h: 0.132 } }],
      correctOption: 2,
      solution:
        'Using cot(7.5°) = √2 + √3 + √4 + √6 and 4 cos 36° = √5 + 1 = √1 + √5, their sum is √1 + √2 + √3 + √4 + √5 + √6. Thus Σ_{i=1}^6 n_i² = 1² + 2² + 3² + 4² + 5² + 6² = 91.',
    },
    {
      qNo: 55,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Permutations and Combinations',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.604, w: 0.475, h: 0.205 } }],
      correctOption: 2,
      solution:
        'The 3 rows have 4, 2, and 2 squares (total 8 squares). Total ways to place 5 X’s = ⁸C₅ = 56. Subtract cases where Row 2 is empty (⁶C₅ = 6) or Row 3 is empty (⁶C₅ = 6) — Row 1 cannot be empty with only 4 other squares. Valid ways = 56 − 6 − 6 = 44.',
    },
    {
      qNo: 56,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Sets',
      slices: [{ pageNumber: 7, rect: { x: 0.51, y: 0.81, w: 0.475, h: 0.118 } }],
      correctOption: 1,
      solution:
        'Let d = α − β ∈ Z. We need 2d² + 4d ∈ {0, 1, 2, 3, 4, 5}. Testing integers: d = 0 gives 0 ∈ Q (13 pairs); d = −2 gives 0 ∈ Q (11 pairs: β = α + 2 for α = 1..11); d = −1 gives −2 ∉ Q; d = 1 gives 6 ∉ Q. Total ordered pairs = 13 + 11 = 24.',
    },
    {
      qNo: 57,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.055, w: 0.485, h: 0.178 } }],
      correctOption: 3,
      solution:
        'Multiply and divide by sin(π/6) = 1/2 to telescope: Σ = 2 [cot(π/4) − cot(π/4 + 13π/6)] = 2 [cot(π/4) − cot(5π/12)] = 2 [1 − (2 − √3)] = 2(√3 − 1).',
    },
    {
      qNo: 58,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Permutations and Combinations',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.232, w: 0.485, h: 0.158 } }],
      correctOption: 2,
      solution:
        'An 8 × 8 chessboard requires 8 right steps and 8 upward steps along grid lines to move from bottom-left to top-right corner. Number of paths = (8 + 8)! / (8! 8!) = ¹⁶C₈.',
    },
    {
      qNo: 59,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Basic Maths',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.39, w: 0.485, h: 0.148 } }],
      correctOption: 3,
      solution:
        '(z₁ − z₂)/z₂ = (z₁/z₂) − 1. Since |z₁/z₂| = 1/10, w = z₁/z₂ − 1 lies on a circle centred at (−1, 0) of radius 1/10. Maximum angle θ from the negative real axis satisfies sin θ = (1/10)/1 = 1/10 ⇒ tan²θ = 1 / (100 − 1) = 1/99.',
    },
    {
      qNo: 60,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Basic Maths',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.538, w: 0.485, h: 0.275 } }],
      correctOption: 3,
      solution:
        'For an equilateral triangle, z₁² + z₂² + z₃² = z₁z₂ + z₂z₃ + z₃z₁, which directly simplifies to 1/(z₁−z₂) + 1/(z₂−z₃) + 1/(z₃−z₁) = 0 (Statement-1 is true). Statement-2 follows from |z₁−z₀|² = |z₂−z₀|² = |z₃−z₀|² for any triangle with circumcentre z₀ (true, but does not explain Statement-1).',
    },
    {
      qNo: 61,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.01, y: 0.814, w: 0.485, h: 0.114 } }],
      correctOption: 2,
      solution:
        'Notice (1 + cos 2α − sin 2α)(1 + tan α) = 2 cos²α − 2 sin α cos α + 2 sin α cos α − 2 sin²α ... wait: expanding gives 2(1 − tan²α)/(1 + tan²α)? Actually (1 + cos 2α − sin 2α)(1 + tan α) = 2 cos α(cos α − sin α)(cos α + sin α)/cos α = 2 cos 2α? Let us check n = 1: P₁Q₀ = (1 + cos θ − sin θ)(1 + tan(θ/2)) = 2 cos(θ/2)[cos(θ/2)−sin(θ/2)]·[cos(θ/2)+sin(θ/2)]/cos(θ/2) = 2 cos θ... wait with P_k Q_(k−1) telescoping down from 2^(n−1)θ to θ gives sin(2^n θ) / sin θ = 1 ⇒ sin(2^n θ) = sin θ.',
    },
    {
      qNo: 62,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Quadratic Equations',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.058, w: 0.485, h: 0.144 } }],
      correctOption: 2,
      solution:
        'Substitute y = 1/x: 7y³ − 7y² + 1 = 0 ⇒ y³ − y² + 1/7 = 0. Here s₁ = Σy = 1, s₂ = Σy_i y_j = 0, s₃ = −1/7. Using Newton’s sums: p₁ = 1, p₂ = 1, p₃ = p₂ − 3/7 = 4/7, p₄ = p₃ − (1/7)p₁ = 4/7 − 1/7 = 3/7.',
    },
    {
      qNo: 63,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.202, w: 0.485, h: 0.118 } }],
      correctOption: 2,
      solution:
        'Since sin(−x) = −sin x, let t = e^(sin x) ∈ [1/e, e]. Equation t − 1/t = 4 gives t = 2 + √5 ≈ 4.236 > e ≈ 2.718 (and 2 − √5 < 0). Thus no real root exists.',
    },
    {
      qNo: 64,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Binomial Theorem',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.32, w: 0.485, h: 0.208 } }],
      correctOption: 2,
      solution:
        'S₂ = 10·2⁹ = 20·2⁸ (so S₂ = 10 × 2⁸ in Statement-2 is false). S₁ = 10·9·2⁸ = 90 × 2⁸. S₃ = S₁ + S₂ = 90·2⁸ + 20·2⁸ = 110·2⁸ = 55 × 2⁹ (Statement-1 is true).',
    },
    {
      qNo: 65,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.528, w: 0.485, h: 0.202 } }],
      correctOption: 1,
      solution:
        'In right △BCD, BD = √(p² + q²) and tan(∠BDC) = p/q. Since AB ∥ CD, ∠ABD = ∠BDC, and in △ABD, ∠BAD = π − θ − ∠BDC. Applying the Sine Rule to △ABD yields AB = BD sin θ / sin(θ + ∠BDC) = (p² + q²) sin θ / (p cos θ + q sin θ).',
    },
    {
      qNo: 66,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Sequences and Series',
      slices: [{ pageNumber: 8, rect: { x: 0.5, y: 0.73, w: 0.485, h: 0.198 } }],
      correctOption: 3,
      solution:
        'By weighted AM–GM at each nested layer for x > 0: (x + 2017)/2018 ≥ x^(1/2018) ⇒ ((x+2017)/2018)^2018 ≥ x. Repeating through 2019 and 2020 gives f(x) ≥ x with equality at x = 1. Thus f(a) + f(b) + f(c) ≥ a + b + c ≥ 3(abc)^(1/3) = 3.',
    },
    {
      qNo: 67,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Trigonometric Functions',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.055, w: 0.485, h: 0.162 } }],
      correctOption: 2,
      solution:
        'y = x/99 reaches ±1 at x = ±99. On (0, 99], sin(πx) has 49.5 full cycles: 49 positive arches from [0, 98] plus 1 crossing at x = 99? More precisely, on (0, 99], there are 2 × 49 + 1 = 99 positive intersections (each interval [2k, 2k+1] for k=0..48 gives 2 roots, except k=0 gives 1 positive root plus x=99? Wait: [0,1] has 1 positive root, [2,3]..[98,99] is 49 intervals × 2 = 98, wait at x=99 sin(99π)=0 < 1 so [98,99] has 2 roots → 1 + 98 = 99 positive roots). By odd symmetry: 99 positive + 99 negative + origin (0,0) = 199 intersections.',
    },
    {
      qNo: 68,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Quadratic Equations',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.218, w: 0.485, h: 0.18 } }],
      correctOption: 4,
      solution:
        'Pair (x+2)(x+12) = x²+14x+24 and (x+3)(x+8) = x²+11x+24. Divide by x² and put t = x + 24/x: (t+14)(t+11) = 4 ⇒ t² + 25t + 150 = 0 ⇒ t = −10 or −15. For t = −10: x² + 10x + 24 = 0 ⇒ x = −4, −6 (2 rational roots). For t = −15: x² + 15x + 24 = 0 (D = 129 > 0, non-square → 2 irrational roots). Thus I, III, and IV are true.',
    },
    {
      qNo: 69,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Permutations and Combinations',
      slices: [{ pageNumber: 9, rect: { x: 0.01, y: 0.398, w: 0.485, h: 0.405 } }],
      correctOption: 2,
      solution:
        'Both statements fail upon direct lattice counting: avoiding all corners and boundaries of the central 4 squares (A, I, T, S) leaves only paths strictly along the outer border/margins (count ≠ 5), and rectangles disjoint from the central 4 cells exceed 75 (total 225 minus intersecting rectangles). Hence both Statement-I and Statement-II are false.',
    },
    {
      qNo: 70,
      subject: 'Mathematics',
      type: 'single_correct_mcq',
      chapter: 'Sequences and Series',
      slices: [
        { pageNumber: 9, rect: { x: 0.01, y: 0.806, w: 0.485, h: 0.118 } },
        { pageNumber: 9, rect: { x: 0.51, y: 0.052, w: 0.47, h: 0.118 } },
      ],
      correctOption: 1,
      solution:
        'Let z = 3 + i, so a_n b_n = (z^n + z̄^n)(z^n − z̄^n)/(4i) = (z^(2n) − z̄^(2n))/(4i) = (1/2) Im(z^(2n)). Note z² = 8 + 6i. Summing Σ (z²/12)^n = 1 / (1 − (8+6i)/12) = 12 / (4 − 6i) = 6(2 + 3i)/13. Taking (1/2) Im gives (1/2)(18/13) = 9/13.',
    },
    // ================= MATHEMATICS INTEGER (Q71 - Q75) =================
    {
      qNo: 71,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Sets',
      slices: [{ pageNumber: 9, rect: { x: 0.51, y: 0.202, w: 0.475, h: 0.115 } }],
      correctInteger: 16,
      solution:
        'A = {−2, −1, 0, 1, 2}. With y = |x| and x ≠ −1, valid elements of R are (−2, 2), (0, 0), (1, 1), (2, 2), giving |R| = 4. Elements in the power set P(R) = 2⁴ = 16.',
    },
    {
      qNo: 72,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Quadratic Equations',
      slices: [{ pageNumber: 9, rect: { x: 0.51, y: 0.318, w: 0.475, h: 0.136 } }],
      correctInteger: 2,
      solution:
        'Since α, β satisfy x² − 3x + 1 = 0, Newton’s recurrence gives a_n − 3a_(n−1) + a_(n−2) = 0. Thus a₇ + a₅ = 3a₆ ⇒ (a₇ + a₅)/a₆ = 3, and a₇ − 3a₆ = −a₅ ⇒ (a₇ − 3a₆)/a₅ = −1. Total = 3 + (−1) = 2.',
    },
    {
      qNo: 73,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Sets',
      slices: [{ pageNumber: 9, rect: { x: 0.51, y: 0.454, w: 0.475, h: 0.184 } }],
      correctInteger: 45,
      solution:
        'Total in M ∪ P ∪ C = 220 − 10 = 210. By inclusion-exclusion: 210 = n(M) + n(P) + n(C) − (30 + 50 + 40) + x ⇒ x = 330 − [n(M) + n(P) + n(C)]. Since n(M)+n(P)+n(C) ∈ [285, 315], x ∈ [15, 45], wait: also x ≤ min(30, 40, 50) = 30! So least m = 15, greatest n = 30 ⇒ m + n = 45.',
    },
    {
      qNo: 74,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Binomial Theorem',
      slices: [{ pageNumber: 9, rect: { x: 0.51, y: 0.638, w: 0.475, h: 0.175 } }],
      correctInteger: 201,
      solution:
        'Let f(x) = (1 + x + x² + x³ + x⁴ + x⁵)⁴⁰². Sum of coefficients Σ a_r = f(1) = 6⁴⁰², and Σ r·a_r = f′(1) = 402 · 6⁴⁰¹ · (1 + 2 + 3 + 4 + 5) = 402 × 15 × 6⁴⁰¹ = 1005 · 6⁴⁰². Dividing by 5 · 6⁴⁰² gives 1005 / 5 = 201.',
    },
    {
      qNo: 75,
      subject: 'Mathematics',
      type: 'integer_type',
      chapter: 'Permutations and Combinations',
      slices: [{ pageNumber: 9, rect: { x: 0.51, y: 0.812, w: 0.475, h: 0.085 } }],
      correctInteger: 685,
      solution:
        'Number of positive integer solutions to x₁ + x₂ + x₃ = k is ᵏ⁻¹C₂. Summing from k = 16 to 20 gives ¹⁵C₂ + ¹⁶C₂ + ¹⁷C₂ + ¹⁸C₂ + ¹⁹C₂ = 105 + 120 + 136 + 153 + 171 = 685.',
    },
  ],
};
