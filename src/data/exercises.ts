import { getLocale, type Locale } from '../i18n/locale'
import type { Exercise } from '../types/models'
import { EXERCISE_TEXTS_EN } from './exercises.en'

/**
 * The fixed GymFlow exercise catalog. Users cannot add or edit exercises, so the muscle
 * mapping below is the single source of truth for all analytics.
 *
 * The texts below are German; the English ones are in `exercises.en.ts`.
 * Adding an exercise: append a definition with a new, unique slug ID, add it to
 * `CATALOG_ORDER`, give it English texts and a figure (`animation/poses.ts`); an exercise on the
 * bench names the back rest angle in `bench`.
 * Never change or reuse an existing ID: logged workouts reference it.
 */
type ExerciseDefinition = Omit<Exercise, 'searchTerms'> & {
  /** Extra search keywords (synonyms, English names, common misspellings). */
  aliases: string[]
}

const DEFINITIONS: ExerciseDefinition[] = [
  {
    id: 'wide-grip-bench-press',
    name: 'Weites Brustdrücken',
    aliases: ['bankdrücken weit', 'wide grip bench press', 'bench press', 'brustrücken', 'kurzhantel bankdrücken', 'dumbbell bench press'],
    description: 'Bankdrücken mit zwei Kurzhanteln und weit geführten Armen – Fokus auf die gesamte Brustmuskulatur.',
    instructions:
      'Flach auf die Bank legen, Füße fest im Boden, Schulterblätter zusammen- und nach unten ziehen. ' +
      'Je eine Kurzhantel im Obergriff über der Brust halten, etwa 1,5-fach schulterbreit. Kontrolliert ' +
      'seitlich neben die untere Brust absenken, die Ellbogen dabei rund 45–60° vom Körper entfernt halten. ' +
      'Unten kurz halten und kraftvoll nach oben drücken, bis die Arme fast gestreckt sind.',
    formCues: ['Schulterblätter bleiben fixiert', 'Leichtes Hohlkreuz, Gesäß auf der Bank', 'Ellbogen nicht 90° abspreizen'],
    breathing: 'Beim Absenken der Hanteln einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Kraftvoll hochdrücken, Schulterblätter bleiben fest', lower: 'Langsam zur unteren Brust, Ellbogen etwa 45°' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 4,
    defaultReps: 10,
  },
  {
    id: 'butterflies',
    name: 'Butterflies',
    aliases: ['butterfly', 'flys', 'fliegende', 'chest fly', 'pec deck'],
    description: 'Isolationsübung für die Brust mit großem Bewegungsradius.',
    instructions:
      'Mit je einer Kurzhantel auf der Flachbank liegen, die Arme leicht gebeugt vor der Brust. ' +
      'In einem weiten Bogen öffnen, bis eine deutliche Dehnung in der Brust spürbar ist, der ' +
      'Ellbogenwinkel bleibt dabei konstant. Anschließend die Arme mit bewusster Brustspannung ' +
      'wieder zusammenführen, als würdest du einen großen Baum umarmen.',
    formCues: ['Ellbogenwinkel nicht verändern', 'Langsame, kontrollierte Dehnung', 'Schultern tief halten'],
    breathing: 'Beim Öffnen der Arme einatmen, beim Zusammenführen ausatmen.',
    phaseCues: { lift: 'Im Bogen zusammenführen, Brust anspannen', lower: 'Weit öffnen, den Ellbogenwinkel halten' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'beginner',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'close-grip-bench-press',
    name: 'Enges Brustdrücken',
    aliases: ['bankdrücken eng', 'close grip bench press', 'enges bankdrücken', 'brustrücken', 'kurzhantel eng'],
    description: 'Enges Drücken mit zwei Kurzhanteln – verlagert den Fokus auf Trizeps und innere Brust.',
    instructions:
      'Auf der Flachbank zwei Kurzhanteln im Neutralgriff (Handflächen zueinander) eng nebeneinander ' +
      'über der Brust halten, Handgelenke gerade über den Ellbogen. Zur unteren Brust absenken und die ' +
      'Ellbogen dabei eng am Oberkörper führen. Aus dem Trizeps heraus nach oben drücken, ohne die ' +
      'Ellbogen nach außen klappen zu lassen.',
    formCues: ['Hanteln bleiben eng beieinander', 'Ellbogen eng am Körper', 'Handgelenke stabil und neutral'],
    breathing: 'Beim Absenken der Hanteln einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Aus dem Trizeps hochdrücken', lower: 'Mit eng anliegenden Ellbogen absenken' },
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'bicep-curls',
    name: 'Bizeps Curls',
    aliases: ['bicep curls', 'bizepscurls', 'curls', 'hantelcurls'],
    description: 'Klassische Isolationsübung für einen kräftigen Bizeps.',
    instructions:
      'Aufrecht stehen, Kurzhanteln seitlich am Körper, die Handflächen zeigen zu den Oberschenkeln. ' +
      'Die Oberarme bleiben fest an den Rumpf gepresst, während du die Gewichte durch Beugen im ' +
      'Ellbogen bis auf Schulterhöhe curlst und dabei die Handgelenke nach außen drehst, bis die ' +
      'Handflächen oben zu den Schultern zeigen. Oben kurz den Bizeps anspannen und langsam, über ' +
      'zwei bis drei Sekunden, mit der Rückdrehung absenken.',
    formCues: ['Kein Schwung aus dem Rücken', 'Ellbogen bleiben am Körper', 'Unten vollständig strecken'],
    breathing: 'Beim Hochführen der Hanteln ausatmen, beim Ablassen einatmen.',
    phaseCues: { lift: 'Ellbogen bleiben am Körper', lower: 'Langsam ablassen, bis die Arme fast gestreckt sind' },
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'lateral-raises',
    name: 'Seitheben',
    aliases: ['lateral raise', 'seitheben kurzhantel', 'side raises'],
    description: 'Gezielte Übung für die seitliche Schulter – sorgt für breite Schultern.',
    instructions:
      'Schulterbreit stehen, Kurzhanteln vor dem Körper, Arme minimal gebeugt. Die Gewichte seitlich ' +
      'bis knapp auf Schulterhöhe anheben und dabei mit den Ellbogen führen, nicht mit den Händen. ' +
      'Kurz halten und kontrolliert absenken, ohne die Spannung unten komplett abzugeben.',
    formCues: ['Nicht über Schulterhöhe heben', 'Nacken entspannt, Schultern tief', 'Leichtes Gewicht, saubere Technik'],
    breathing: 'Beim Anheben der Arme ausatmen, beim Senken einatmen.',
    phaseCues: { lift: 'Bis auf Schulterhöhe, die Ellbogen führen', lower: 'Langsam senken, nicht fallen lassen' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: [],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 15,
  },
  {
    id: 'front-raises',
    name: 'Frontheben',
    aliases: ['front raise', 'frontheben kurzhantel'],
    description: 'Isolationsübung für die vordere Schulter.',
    instructions:
      'Aufrecht stehen, Kurzhanteln im Obergriff vor den Oberschenkeln. Mit leicht gebeugten Armen ' +
      'abwechselnd oder gleichzeitig nach vorne bis auf Augenhöhe heben. Den Oberkörper ruhig halten ' +
      'und die Bewegung langsam zurückführen.',
    formCues: ['Rumpf stabil, kein Zurücklehnen', 'Maximal bis Augenhöhe', 'Kontrollierte Abwärtsphase'],
    breathing: 'Beim Anheben der Arme ausatmen, beim Senken einatmen.',
    phaseCues: { lift: 'Bis auf Schulterhöhe, ohne Schwung', lower: 'Kontrolliert zurück vor die Oberschenkel' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['chest'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'squats',
    name: 'Squats (Kniebeugen)',
    aliases: ['squat', 'kniebeuge', 'kniebeugen', 'dumbbell squat', 'kurzhantel kniebeugen'],
    description: 'Die Königsübung für Beine und Gesäß.',
    instructions:
      'Etwa schulterbreit stehen, Fußspitzen leicht nach außen, die Kurzhanteln vorne auf den Schultern. ' +
      'Brust aufrichten, Rumpf fest anspannen und die Hüfte nach hinten unten absenken, als würdest du ' +
      'dich auf einen Stuhl setzen. Die Knie folgen der Richtung der Fußspitzen. Mindestens bis die Oberschenkel parallel zum Boden sind, ' +
      'dann über die ganze Fußsohle kraftvoll nach oben drücken.',
    formCues: ['Knie nicht nach innen fallen lassen', 'Fersen bleiben am Boden', 'Neutraler Rücken, Blick nach vorn'],
    breathing: 'Beim Absenken einatmen, beim Hochkommen ausatmen.',
    phaseCues: { lift: 'Durch die Fersen hochdrücken', lower: 'Hüfte nach hinten, Knie über den Zehen' },
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'core'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 4,
    defaultReps: 8,
  },
  {
    id: 'lunges',
    name: 'Lunges (Ausfallschritte)',
    aliases: ['lunge', 'ausfallschritt', 'ausfallschritte', 'walking lunges'],
    description: 'Einbeinige Übung für Beine, Gesäß und Stabilität.',
    instructions:
      'Aufrecht stehen, die Kurzhanteln seitlich in den Händen, und einen großen Schritt nach vorne machen. ' +
      'Beide Knie beugen, bis das hintere Knie knapp über dem Boden schwebt und beide Kniegelenke ' +
      'etwa 90° bilden. Das vordere Knie bleibt über dem Fußgelenk. Über die Ferse des vorderen Beins zurück in den Stand drücken und ' +
      'die Seite wechseln.',
    formCues: ['Oberkörper aufrecht', 'Vorderes Knie stabil über dem Fuß', 'Schritt lang genug wählen'],
    breathing: 'Beim Absenken in den Ausfallschritt einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Über die vordere Ferse hochdrücken', lower: 'Das hintere Knie sinkt Richtung Boden' },
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'crunches',
    name: 'Crunches',
    aliases: ['crunch', 'bauchpresse', 'sit ups'],
    description: 'Grundübung für die gerade Bauchmuskulatur.',
    instructions:
      'Auf den Rücken legen, Knie angewinkelt, Füße flach am Boden. Die Kurzhanteln aufrecht auf der ' +
      'Brust halten. Mit dem Ausatmen den oberen Rücken Wirbel für Wirbel einrollen, bis ' +
      'die Schulterblätter vom Boden abheben. Kurz halten und langsam wieder ablegen.',
    formCues: ['Hanteln fest an der Brust', 'Unterer Rücken bleibt am Boden', 'Beim Hochkommen ausatmen'],
    breathing: 'Beim Aufrollen ausatmen, beim Ablegen einatmen.',
    phaseCues: { lift: 'Erst das Kinn, dann den Rücken aufrollen', lower: 'Wirbel für Wirbel ablegen' },
    primaryMuscle: 'core',
    secondaryMuscles: [],
    category: 'core',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 20,
  },
  {
    id: 'russian-twists',
    name: 'Russian Twists',
    aliases: ['russian twist', 'rumpfdrehen'],
    description: 'Rotationsübung für die seitliche Bauchmuskulatur.',
    instructions:
      'Auf den Boden setzen, Knie gebeugt, Oberkörper mit geradem Rücken etwa 45° zurücklehnen. ' +
      'Für mehr Intensität die Füße vom Boden abheben. Den Oberkörper kontrolliert von Seite zu Seite ' +
      'rotieren und die Kurzhanteln jeweils neben die Hüfte führen. Eine Seite plus die ' +
      'andere zählt als eine Wiederholung.',
    formCues: ['Rotation aus dem Rumpf, nicht nur den Armen', 'Rücken bleibt gerade', 'Gleichmäßig atmen'],
    breathing: 'Gleichmäßig weiteratmen: bei jeder Drehung zur Seite ausatmen, in der Mitte einatmen.',
    phaseCues: { lift: 'Aus dem Rumpf zur Seite drehen', lower: 'Zurück zur Mitte, Rücken gerade' },
    primaryMuscle: 'obliques',
    secondaryMuscles: ['core'],
    category: 'core',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    noWave: true,
    defaultSets: 3,
    defaultReps: 20,
  },
  {
    id: 'military-press',
    name: 'Military Press (Schulterdrücken)',
    aliases: ['shoulder press', 'overhead press', 'ohp', 'schulterdrücken', 'military press'],
    description: 'Freie Drückübung über Kopf mit zwei Kurzhanteln für kräftige Schultern und einen stabilen Rumpf.',
    instructions:
      'Stehend, Füße hüftbreit, die Kurzhanteln im Obergriff seitlich auf Schulterhöhe. Gesäß und Bauch ' +
      'fest anspannen. Die Hanteln senkrecht nach oben drücken und oben leicht zusammenführen, bis die ' +
      'Arme gestreckt sind. Kontrolliert zurück auf Schulterhöhe absenken.',
    formCues: ['Kein Hohlkreuz – Rumpf fest', 'Hanteln auf gerader Linie führen', 'Handgelenke über den Ellbogen'],
    breathing: 'Beim Hochdrücken ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Gerade über den Kopf drücken', lower: 'Kontrolliert bis auf Kinnhöhe' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps', 'core'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    defaultSets: 4,
    defaultReps: 8,
  },
  {
    id: 'one-arm-dumbbell-row',
    name: 'Einarmiges Rudern',
    aliases: ['one arm row', 'one arm dumbbell row', 'single arm row', 'kurzhantelrudern einarmig', 'rudern einarmig'],
    description: 'Rudern mit einer Hand, die andere abgestützt – für einen breiten, kräftigen Rücken.',
    instructions:
      'In Schrittstellung stehen, das vordere Knie gebeugt, und die freie Hand auf den vorderen ' +
      'Oberschenkel stützen. Den Oberkörper mit geradem Rücken weit nach vorne neigen, die Kurzhantel ' +
      'hängt im Neutralgriff unter der Schulter. Den Ellbogen nah am Körper nach hinten oben ziehen, bis ' +
      'die Hantel neben der Hüfte ist, oben das Schulterblatt zur Wirbelsäule ziehen. Kontrolliert ' +
      'absenken, bis der Arm gestreckt ist. Alle Wiederholungen auf einer Seite, dann wechseln.',
    formCues: ['Rücken gerade, Hüfte bleibt parallel zum Boden', 'Mit dem Ellbogen ziehen, nicht mit der Hand', 'Oberkörper nicht aufdrehen'],
    breathing: 'Beim Hochziehen ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Den Ellbogen zur Hüfte ziehen', lower: 'Arm lang werden lassen, Rücken bleibt gerade' },
    primaryMuscle: 'back',
    secondaryMuscles: ['biceps', 'shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'bent-over-row',
    name: 'Vorgebeugtes Rudern',
    aliases: ['bent over row', 'dumbbell row', 'kurzhantelrudern', 'rudern vorgebeugt', 'langhantelrudern'],
    description: 'Beidarmiges Rudern im Vorbeugen für den ganzen oberen Rücken.',
    instructions:
      'Hüftbreit stehen, die Knie leicht beugen und den Oberkörper mit geradem Rücken etwa 45° nach ' +
      'vorne neigen, die Hüfte schiebt dabei nach hinten. Die Kurzhanteln hängen im Neutralgriff ' +
      'unter den Schultern. Beide Ellbogen nah am Körper nach hinten oben ziehen, bis die Hanteln neben ' +
      'der Hüfte sind, und die Schulterblätter zusammenziehen. Langsam absenken, ohne den Oberkörper ' +
      'aufzurichten.',
    formCues: ['Rücken bleibt gerade, kein Rundrücken', 'Oberkörperwinkel bleibt gleich', 'Schulterblätter oben zusammenziehen'],
    breathing: 'Beim Hochziehen ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Ellbogen nach hinten, Schulterblätter zusammen', lower: 'Langsam strecken, Rücken bleibt gerade' },
    primaryMuscle: 'back',
    secondaryMuscles: ['biceps', 'shoulders', 'hamstrings'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    defaultSets: 4,
    defaultReps: 10,
  },
  {
    id: 'reverse-flys',
    name: 'Reverse Flys',
    aliases: ['reverse fly', 'reverse flies', 'rear delt fly', 'vorgebeugtes seitheben', 'butterfly reverse'],
    description: 'Vorgebeugtes Seitheben für die hintere Schulter und den oberen Rücken.',
    instructions:
      'Die Knie beugen und den Oberkörper mit geradem Rücken fast waagerecht nach vorne neigen. Die ' +
      'Kurzhanteln hängen mit leicht gebeugten Armen unter der Brust, die Handflächen zeigen ' +
      'zueinander. Die Arme in einem weiten Bogen seitlich bis auf Schulterhöhe öffnen, der ' +
      'Ellbogenwinkel bleibt dabei gleich. Oben kurz halten und langsam zurückführen.',
    formCues: ['Ellbogenwinkel nicht verändern', 'Nicht mit Schwung aus dem Oberkörper', 'Leichtes Gewicht, Schultern weg von den Ohren'],
    breathing: 'Beim Öffnen der Arme ausatmen, beim Zurückführen einatmen.',
    phaseCues: { lift: 'Arme weit öffnen, Schulterblätter zusammen', lower: 'Langsam zurück, die Spannung halten' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['back'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 15,
  },
  {
    id: 'romanian-deadlift',
    name: 'Rumänisches Kreuzheben',
    aliases: ['romanian deadlift', 'rdl', 'kreuzheben', 'kreuzheben gestreckt', 'stiff leg deadlift', 'deadlift'],
    description: 'Hüftbeuge mit zwei Kurzhanteln für Beinrückseite und Gesäß.',
    instructions:
      'Hüftbreit stehen, die Kurzhanteln im Obergriff vor den Oberschenkeln. Die Knie leicht ' +
      'entriegeln und die Hüfte weit nach hinten schieben, der Rücken bleibt dabei gerade. Die Hanteln ' +
      'gleiten eng an den Beinen entlang nach unten, bis etwa auf Kniehöhe oder bis die Dehnung in der ' +
      'Beinrückseite deutlich wird. Die Hüfte kraftvoll nach vorne bringen und oben das Gesäß anspannen.',
    formCues: ['Rücken gerade, Blick zum Boden', 'Hanteln bleiben nah an den Beinen', 'Bewegung kommt aus der Hüfte, nicht aus den Knien'],
    breathing: 'Beim Absenken einatmen, beim Aufrichten ausatmen.',
    phaseCues: { lift: 'Hüfte nach vorn schieben, Po anspannen', lower: 'Hüfte nach hinten, Hanteln nah am Bein' },
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'back'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'overhead-triceps-extension',
    name: 'Trizeps-Überkopfdrücken',
    aliases: ['overhead triceps extension', 'triceps extension', 'trizepsdrücken über kopf', 'french press', 'trizeps strecken'],
    description: 'Streckübung über dem Kopf für den langen Kopf des Trizeps.',
    instructions:
      'Aufrecht stehen und die Kurzhanteln im Neutralgriff mit gestreckten Armen über den Kopf ' +
      'bringen. Die Oberarme bleiben senkrecht neben dem Kopf, die Ellbogen zeigen nach vorne. Nur ' +
      'die Unterarme langsam hinter den Kopf absenken, bis die Ellbogen deutlich gebeugt sind. Aus dem ' +
      'Trizeps heraus wieder strecken, ohne die Oberarme zu bewegen.',
    formCues: ['Oberarme bleiben ruhig neben dem Kopf', 'Ellbogen zeigen nach vorne, nicht zur Seite', 'Rumpf fest, kein Hohlkreuz'],
    breathing: 'Beim Absenken einatmen, beim Strecken ausatmen.',
    phaseCues: { lift: 'Nur die Unterarme strecken', lower: 'Langsam hinter den Kopf, Oberarme bleiben ruhig' },
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'hammer-curls',
    name: 'Hammer-Curls',
    aliases: ['hammer curl', 'hammercurls', 'neutralgriff curls'],
    description: 'Curls im Neutralgriff für Bizeps, Oberarmmuskel und Unterarme.',
    instructions:
      'Aufrecht stehen, die Kurzhanteln seitlich am Körper, die Daumen zeigen nach vorne. Die ' +
      'Oberarme bleiben am Rumpf, während du die Hanteln durch Beugen im Ellbogen bis auf Schulterhöhe ' +
      'curlst. Der Griff dreht sich dabei nicht, die Daumen zeigen oben zu den Schultern. Kontrolliert ' +
      'absenken, bis die Arme gestreckt sind.',
    formCues: ['Handgelenke bleiben gerade', 'Ellbogen bleiben am Körper', 'Kein Schwung aus dem Rücken'],
    breathing: 'Beim Hochführen der Hanteln ausatmen, beim Ablassen einatmen.',
    phaseCues: { lift: 'Daumen oben, Ellbogen am Körper', lower: 'Langsam ablassen, ohne Schwung' },
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'calf-raises',
    name: 'Wadenheben',
    aliases: ['calf raise', 'calf raises', 'wadenheben stehend', 'zehenstand'],
    description: 'Fersenheben im Stand mit zwei Kurzhanteln für kräftige Waden.',
    instructions:
      'Aufrecht stehen, Füße hüftbreit, die Kurzhanteln hängen seitlich. Die Fersen so weit wie möglich ' +
      'anheben, bis du auf den Fußballen stehst, oben kurz halten. Langsam absenken, bis die Fersen ' +
      'wieder am Boden sind. Für mehr Bewegungsumfang mit den Fußballen auf einer Stufe stehen.',
    formCues: ['Knie gestreckt, aber nicht durchgedrückt', 'Oben eine Sekunde halten', 'Gewicht über dem großen Zeh'],
    breathing: 'Beim Anheben ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Fersen so hoch wie möglich', lower: 'Langsam ganz nach unten' },
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 15,
  },
  {
    id: 'push-ups',
    name: 'Liegestütze',
    aliases: ['push ups', 'pushups', 'push-up', 'liegestütz', 'liegestuetze', 'liegestützen'],
    description: 'Die Grundübung ohne Gerät für Brust, Schultern und Trizeps – der Körper bleibt ein festes Brett.',
    instructions:
      'Die Hände etwas breiter als schulterbreit auf den Boden setzen, die Finger zeigen nach vorn, die ' +
      'Füße stehen hüftbreit auf den Zehenballen. Bauch und Gesäß anspannen, sodass Kopf, Rumpf und Beine ' +
      'eine Linie bilden. Die Ellbogen im Winkel von etwa 45° nach hinten beugen und die Brust bis knapp ' +
      'über den Boden absenken. Kraftvoll vom Boden wegdrücken, bis die Arme fast gestreckt sind.',
    formCues: ['Körper bleibt eine gerade Linie', 'Ellbogen etwa 45° vom Körper', 'Hüfte weder durchhängen lassen noch hochschieben'],
    breathing: 'Beim Absenken einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Den Boden wegdrücken, Körper bleibt eine Linie', lower: 'Brust kontrolliert zum Boden' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders', 'core'],
    category: 'strength',
    equipment: 'bodyweight',
    difficulty: 'intermediate',
    usesWeight: false,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'diamond-push-ups',
    name: 'Diamond-Liegestütze',
    aliases: ['diamond push ups', 'diamond pushups', 'diamant liegestütze', 'enge liegestütze', 'trizeps liegestütze', 'close grip push ups'],
    description: 'Liegestütze mit eng zusammengeführten Händen – deutlich schwerer und mit klarem Fokus auf den Trizeps.',
    instructions:
      'In die Liegestützposition gehen und die Hände unter der Brust zusammenführen, sodass Daumen und ' +
      'Zeigefinger eine Raute bilden. Bauch und Gesäß anspannen. Die Brust kontrolliert zu den Händen ' +
      'absenken und die Ellbogen dabei eng am Oberkörper nach hinten führen. Aus dem Trizeps heraus wieder ' +
      'hochdrücken, ohne die Ellbogen nach außen klappen zu lassen.',
    formCues: ['Ellbogen eng am Körper', 'Hände unter der Brust, nicht unter dem Gesicht', 'Schultern weg von den Ohren'],
    breathing: 'Beim Absenken einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Aus dem Trizeps hochdrücken', lower: 'Mit eng anliegenden Ellbogen absenken' },
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'shoulders'],
    category: 'strength',
    equipment: 'bodyweight',
    difficulty: 'advanced',
    usesWeight: false,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 8,
  },
  {
    id: 'pike-push-ups',
    name: 'Pike-Liegestütze',
    aliases: ['pike push ups', 'pike pushups', 'hecht liegestütze', 'schulter liegestütze', 'umgekehrtes v'],
    description: 'Liegestütze im umgekehrten V – trainiert die Schultern wie Überkopfdrücken mit dem eigenen Körpergewicht.',
    instructions:
      'Aus dem Liegestütz die Hüfte weit nach oben schieben, bis der Körper ein umgekehrtes V bildet. Die ' +
      'Hände stehen schulterbreit, die Beine bleiben möglichst gestreckt, das Gewicht liegt über den Händen. ' +
      'Die Ellbogen schräg nach hinten beugen und den Kopf kontrolliert zum Boden zwischen den Händen ' +
      'absenken. Kraftvoll zurück in die Ausgangsposition drücken.',
    formCues: ['Hüfte bleibt hoch', 'Ellbogen schräg nach hinten, nicht zur Seite', 'Kopf kurz vor dem Boden stoppen'],
    breathing: 'Beim Absenken des Kopfes einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Über die Schultern hochdrücken', lower: 'Kopf kontrolliert Richtung Boden' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps'],
    category: 'strength',
    equipment: 'bodyweight',
    difficulty: 'advanced',
    usesWeight: false,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 8,
  },
  {
    id: 'v-ups',
    name: 'V-Ups',
    aliases: ['v up', 'v-sit ups', 'klappmesser', 'taschenmesser', 'jackknife', 'jack knife'],
    description: 'Anspruchsvolle Bauchübung: Oberkörper und gestreckte Beine kommen gleichzeitig zum V nach oben.',
    instructions:
      'Flach auf den Rücken legen, die Arme gestreckt über dem Kopf, die Beine gestreckt und geschlossen. ' +
      'Den Bauch anspannen und den unteren Rücken in den Boden drücken. Oberkörper und Beine gleichzeitig ' +
      'anheben und mit den Händen Richtung Schienbeine greifen, bis du auf dem Gesäß balancierst. Langsam ' +
      'und kontrolliert in die Ausgangslage zurück absenken.',
    formCues: ['Beine bleiben gestreckt', 'Bewegung aus dem Bauch, nicht mit Schwung', 'Unteren Rücken beim Absenken kontrollieren'],
    breathing: 'Beim Hochkommen ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Hände und Füße treffen sich oben', lower: 'Langsam ablegen, ohne aufzuschlagen' },
    primaryMuscle: 'core',
    secondaryMuscles: ['obliques', 'quads'],
    category: 'core',
    equipment: 'bodyweight',
    difficulty: 'advanced',
    usesWeight: false,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarische Kniebeugen',
    aliases: ['bulgarian split squat', 'bulgarian split squats', 'split squats', 'bulgarische split squats', 'ausfallschritt bank'],
    description: 'Einbeinige Kniebeuge mit dem hinteren Fuß auf der Bank – fordert Beine, Gesäß und Gleichgewicht.',
    instructions:
      'Mit dem Rücken zur Bank stehen, je eine Kurzhantel seitlich in den Händen. Einen großen Schritt nach ' +
      'vorn machen und den Spann des hinteren Fußes auf die Bank legen. Das hintere Knie gerade nach unten ' +
      'Richtung Boden sinken lassen, bis der vordere Oberschenkel etwa waagerecht ist; der Oberkörper neigt ' +
      'sich dabei leicht nach vorn. Über die Ferse des vorderen Beins wieder hochdrücken. Erst alle ' +
      'Wiederholungen auf einer Seite, dann wechseln.',
    formCues: ['Vorderes Knie zeigt über die Zehen, nicht nach innen', 'Gewicht auf dem vorderen Bein', 'Hüfte bleibt gerade'],
    breathing: 'Beim Absenken einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Über die vordere Ferse hochdrücken', lower: 'Senkrecht nach unten sinken' },
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'advanced',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 8,
  },
  {
    id: 'thrusters',
    name: 'Thrusters',
    aliases: ['thruster', 'kurzhantel thrusters', 'dumbbell thrusters', 'squat press', 'kniebeuge mit drücken'],
    description: 'Kniebeuge und Überkopfdrücken in einer fließenden Bewegung – Ganzkörperübung mit hohem Puls.',
    instructions:
      'Hüftbreit stehen, die Kurzhanteln vor den Schultern, die Ellbogen zeigen nach vorn unten. In eine ' +
      'tiefe Kniebeuge sinken, die Brust bleibt aufrecht, die Fersen am Boden. Explosiv aus den Beinen ' +
      'hochdrücken und den Schwung nutzen, um die Hanteln ohne Pause über den Kopf zu drücken, bis die Arme ' +
      'gestreckt sind. Die Hanteln kontrolliert zurück auf die Schultern führen und direkt in die nächste ' +
      'Kniebeuge gehen.',
    formCues: ['Erst die Beine, dann die Arme', 'Fersen bleiben am Boden', 'Oben kein Hohlkreuz'],
    breathing: 'Unten einatmen, beim Hochdrücken über den Kopf ausatmen.',
    phaseCues: { lift: 'Aus den Beinen in einem Zug über den Kopf', lower: 'Hanteln zu den Schultern, tief in die Hocke' },
    primaryMuscle: 'quads',
    secondaryMuscles: ['shoulders', 'glutes', 'triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'renegade-rows',
    name: 'Renegade Rows',
    aliases: ['renegade row', 'plank rudern', 'rudern im liegestütz', 'liegestütz rudern', 'plank row'],
    description: 'Rudern aus dem hohen Liegestütz auf zwei Kurzhanteln – Rücken und Rumpf arbeiten zusammen.',
    instructions:
      'In den hohen Liegestütz gehen, die Hände umfassen zwei Kurzhanteln unter den Schultern, die Füße ' +
      'stehen etwas breiter als hüftbreit. Bauch und Gesäß fest anspannen. Eine Hantel zur unteren Rippe ' +
      'rudern, der Ellbogen streicht dabei eng am Körper nach hinten, ohne dass sich die Hüfte mitdreht. ' +
      'Kontrolliert absetzen und die Seite wechseln.',
    formCues: ['Hüfte bleibt parallel zum Boden', 'Breiter Fußstand für mehr Halt', 'Nur Hanteln verwenden, die nicht wegrollen'],
    breathing: 'Beim Rudern ausatmen, beim Absetzen einatmen.',
    phaseCues: { lift: 'Ellbogen zur Hüfte, Hüfte bleibt gerade', lower: 'Die Hantel ruhig absetzen' },
    primaryMuscle: 'back',
    secondaryMuscles: ['core', 'biceps', 'shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'advanced',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 8,
  },
  {
    id: 'arnold-press',
    name: 'Arnold Press',
    aliases: ['arnold presse', 'arnold drücken', 'arnold dumbbell press', 'schulterdrücken mit drehung'],
    description: 'Schulterdrücken mit Drehung der Handgelenke – trifft alle drei Anteile des Deltamuskels.',
    instructions:
      'Aufrecht stehen, die Kurzhanteln vor dem Gesicht auf Kinnhöhe, die Handflächen zeigen zu dir, die ' +
      'Ellbogen nach vorn. Beim Hochdrücken die Arme zur Seite öffnen und die Handgelenke nach außen drehen, ' +
      'sodass die Handflächen oben nach vorn zeigen. Über dem Kopf die Arme fast strecken, dann die Bewegung ' +
      'genau rückwärts ausführen.',
    formCues: ['Drehen und Drücken in einer Bewegung', 'Rumpf fest, kein Hohlkreuz', 'Oben nicht ganz durchstrecken'],
    breathing: 'Beim Hochdrücken ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Arme öffnen und dabei die Handgelenke drehen', lower: 'Zurück vor das Gesicht drehen' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  // ─── With an adjustable bench ──────────────────────────────────────────────
  {
    id: 'incline-dumbbell-press',
    name: 'Schrägbankdrücken',
    aliases: ['schrägbank drücken', 'incline dumbbell press', 'incline press', 'kurzhantel schrägbankdrücken', 'schrägbank'],
    description: 'Kurzhanteldrücken auf der Schrägbank – betont die obere Brust und die vordere Schulter.',
    instructions:
      'Die Rückenlehne auf etwa 30° stellen. Mit dem Rücken an der Lehne sitzen, Füße fest am Boden, Schulterblätter ' +
      'zusammen- und nach unten ziehen. Die Kurzhanteln im Obergriff über den Schultern halten. Kontrolliert seitlich ' +
      'neben die obere Brust absenken, die Ellbogen dabei etwa 45–60° vom Körper entfernt. Kraftvoll senkrecht nach ' +
      'oben drücken, bis die Arme fast gestreckt sind.',
    formCues: ['Lehne nicht steiler als 45°', 'Schulterblätter bleiben an der Lehne', 'Hanteln über den Schultern, nicht über dem Gesicht'],
    breathing: 'Beim Absenken der Hanteln einatmen, beim Hochdrücken ausatmen.',
    phaseCues: { lift: 'Über der oberen Brust hochdrücken', lower: 'Langsam neben die obere Brust' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 30,
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 4,
    defaultReps: 10,
  },
  {
    id: 'incline-dumbbell-fly',
    name: 'Schrägbank-Butterflies',
    aliases: ['incline fly', 'incline flyes', 'incline dumbbell fly', 'schrägbank fliegende', 'fliegende schrägbank'],
    description: 'Butterflies auf der Schrägbank – dehnt und isoliert die obere Brust.',
    instructions:
      'Die Lehne auf etwa 30° stellen und mit dem ganzen Rücken anlehnen. Die Kurzhanteln mit leicht gebeugten Armen ' +
      'über der Brust halten, die Handflächen zeigen zueinander. In einem weiten Bogen seitlich öffnen, bis die ' +
      'Oberarme etwa auf Höhe der Lehne sind und die Brust deutlich gedehnt ist; der Ellbogenwinkel bleibt dabei ' +
      'gleich. Mit Brustspannung im selben Bogen zurückführen.',
    formCues: ['Ellbogenwinkel nicht verändern', 'Oberarme nicht unter die Lehne sinken lassen', 'Leichter als beim Drücken'],
    breathing: 'Beim Öffnen der Arme einatmen, beim Zusammenführen ausatmen.',
    phaseCues: { lift: 'Im Bogen zusammenführen', lower: 'Weit öffnen, Ellbogen leicht gebeugt' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 30,
    difficulty: 'beginner',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'dumbbell-pullover',
    name: 'Überzüge (Pullover)',
    aliases: ['pullover', 'dumbbell pullover', 'kurzhantel pullover', 'überzug', 'überzüge'],
    description: 'Eine Kurzhantel mit beiden Händen im Bogen hinter den Kopf führen – dehnt Brust und breiten Rückenmuskel.',
    instructions:
      'Rücklings auf der Flachbank liegen, Füße fest am Boden. Eine Kurzhantel senkrecht halten: Beide Handflächen ' +
      'liegen unter der oberen Hantelscheibe, die Daumen umgreifen den Griff. Mit leicht gebeugten Armen über der Brust ' +
      'beginnen. Die Hantel in einem Bogen langsam hinter den Kopf absenken, bis die Oberarme etwa in Linie mit dem ' +
      'Oberkörper sind. Im selben Bogen zurück über die Brust führen.',
    formCues: ['Ellbogen bleiben leicht gebeugt', 'Rippen unten halten, kein Hohlkreuz', 'Nur so tief, wie die Schultern es zulassen'],
    breathing: 'Beim Absenken hinter den Kopf einatmen, beim Zurückführen ausatmen.',
    phaseCues: { lift: 'Die Hantel im Bogen über die Brust führen', lower: 'Langsam hinter den Kopf, Arme fast gestreckt' },
    primaryMuscle: 'chest',
    secondaryMuscles: ['back', 'triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'lying-triceps-extension',
    name: 'Liegendes Trizepsstrecken',
    aliases: ['skull crusher', 'skull crushers', 'lying triceps extension', 'french press liegend', 'stirndrücken', 'liegendes trizepsdrücken'],
    description: 'Trizepsstrecken im Liegen auf der Flachbank – nur die Unterarme bewegen sich.',
    instructions:
      'Rücklings auf der Flachbank liegen und die Kurzhanteln im Neutralgriff (Handflächen zueinander) mit gestreckten ' +
      'Armen über den Schultern halten. Die Oberarme leicht in Richtung Kopf neigen und so fixieren. Nur die Ellbogen ' +
      'beugen und die Hanteln langsam neben den Kopf absenken. Aus dem Trizeps heraus wieder strecken, ohne die ' +
      'Oberarme zu bewegen.',
    formCues: ['Oberarme bleiben ruhig', 'Ellbogen zeigen zur Decke, nicht nach außen', 'Hanteln neben den Kopf, nicht auf die Stirn'],
    breathing: 'Beim Absenken einatmen, beim Strecken ausatmen.',
    phaseCues: { lift: 'Unterarme strecken, Oberarme bleiben ruhig', lower: 'Hanteln langsam neben den Kopf' },
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'intermediate',
    usesWeight: true,
    lowersFirst: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'seated-shoulder-press',
    name: 'Schulterdrücken sitzend',
    aliases: ['seated shoulder press', 'seated dumbbell press', 'seated overhead press', 'kurzhantel schulterdrücken sitzend'],
    description: 'Überkopfdrücken mit Rückenlehne – stabil und mit klarem Fokus auf die Schultern.',
    instructions:
      'Die Rückenlehne fast senkrecht stellen (etwa 80°). Aufrecht sitzen, Rücken an der Lehne, Füße fest am Boden. ' +
      'Die Kurzhanteln im Obergriff seitlich auf Schulterhöhe halten, die Unterarme senkrecht. Senkrecht nach oben ' +
      'drücken, bis die Arme fast gestreckt sind, oben die Hanteln leicht zusammenführen. Kontrolliert zurück auf ' +
      'Schulterhöhe absenken.',
    formCues: ['Rücken bleibt an der Lehne', 'Unterarme senkrecht unter den Hanteln', 'Oben nicht ganz durchstrecken'],
    breathing: 'Beim Hochdrücken ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Gerade nach oben drücken, Rücken an der Lehne', lower: 'Kontrolliert bis auf Ohrhöhe' },
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 80,
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'chest-supported-row',
    name: 'Brustgestütztes Rudern',
    aliases: ['chest supported row', 'incline row', 'incline dumbbell row', 'schrägbankrudern', 'rudern schrägbank', 'bauchlage rudern'],
    description: 'Rudern in Bauchlage auf der Schrägbank – der Rücken arbeitet, ohne den unteren Rücken zu belasten.',
    instructions:
      'Die Rückenlehne auf 30–45° stellen und dich mit der Brust auf die Lehne legen, das Kinn knapp über dem oberen ' +
      'Ende, die Füße fest am Boden. Die Kurzhanteln hängen im Neutralgriff senkrecht unter den Schultern. Beide ' +
      'Ellbogen nah am Körper nach hinten oben ziehen, bis die Hanteln neben den Rippen sind, und die Schulterblätter ' +
      'zusammenziehen. Langsam absenken, bis die Arme gestreckt sind.',
    formCues: ['Brust bleibt auf der Lehne', 'Mit den Ellbogen ziehen, nicht mit den Händen', 'Schultern weg von den Ohren'],
    breathing: 'Beim Hochziehen ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Ellbogen nach hinten ziehen, Brust bleibt am Polster', lower: 'Arme langsam lang werden lassen' },
    primaryMuscle: 'back',
    secondaryMuscles: ['biceps', 'shoulders'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 35,
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'incline-curls',
    name: 'Schrägbank-Curls',
    aliases: ['incline curls', 'incline curl', 'incline dumbbell curl', 'schrägbank bizeps curls'],
    description: 'Bizeps-Curls zurückgelehnt auf der Schrägbank – die hängenden Arme dehnen den Bizeps schon am Start.',
    instructions:
      'Die Lehne auf 45–60° stellen und mit dem ganzen Rücken anlehnen. Die Arme hängen mit den Kurzhanteln senkrecht ' +
      'nach unten, die Handflächen zeigen zum Körper. Die Oberarme bleiben senkrecht, während du die Hanteln durch ' +
      'Beugen im Ellbogen hochcurlst und die Handgelenke dabei nach außen drehst. Oben kurz halten und langsam ganz ' +
      'absenken.',
    formCues: ['Oberarme bleiben senkrecht', 'Schultern bleiben an der Lehne', 'Unten vollständig strecken'],
    breathing: 'Beim Hochführen der Hanteln ausatmen, beim Ablassen einatmen.',
    phaseCues: { lift: 'Ellbogen bleiben hinter dem Körper', lower: 'Langsam ganz strecken' },
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 55,
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'concentration-curls',
    name: 'Konzentrationscurls',
    aliases: ['concentration curl', 'concentration curls', 'konzentrations curls', 'einarmige curls sitzend'],
    description: 'Einarmige Curls im Sitzen, der Ellbogen am Oberschenkel abgestützt – Schwung ist unmöglich.',
    instructions:
      'Auf das Ende der Bank setzen, die Beine weit gegrätscht, die Füße fest am Boden. Mit geradem Rücken nach vorn ' +
      'lehnen und die Rückseite des Oberarms an die Innenseite des Oberschenkels legen, die Kurzhantel hängt im ' +
      'Untergriff. Die freie Hand stützt sich auf das andere Knie. Nur den Unterarm zur Schulter curlen, oben den ' +
      'Bizeps fest anspannen und langsam absenken, bis der Arm gestreckt ist. Alle Wiederholungen auf einer Seite, ' +
      'dann wechseln.',
    formCues: ['Ellbogen bleibt am Oberschenkel', 'Oberkörper bewegt sich nicht', 'Oben eine Sekunde anspannen'],
    breathing: 'Beim Hochcurlen ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Nur den Unterarm beugen', lower: 'Langsam ablassen, Ellbogen bleibt am Bein' },
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
  {
    id: 'hip-thrust',
    name: 'Hip Thrust',
    aliases: ['hip thrust', 'hip thrusts', 'hüftstrecken', 'hüftheben', 'beckenheben bank', 'glute bridge bank'],
    description: 'Hüftstrecken mit dem oberen Rücken auf der Bank – eine der wirksamsten Übungen für das Gesäß.',
    instructions:
      'Mit dem Rücken vor die quer stehende Bank setzen und den oberen Rücken knapp unter den Schulterblättern auf die ' +
      'Kante legen. Die Füße stehen hüftbreit flach am Boden, eine Kurzhantel liegt quer auf der Hüfte und wird mit ' +
      'beiden Händen gehalten. Über die Fersen die Hüfte nach oben drücken, bis Schultern, Hüfte und Knie eine Linie ' +
      'bilden, die Knie oben etwa im rechten Winkel. Oben das Gesäß fest anspannen, dann die Hüfte kontrolliert ' +
      'absenken.',
    formCues: ['Kinn leicht zur Brust, Blick nach vorn', 'Oben kein Hohlkreuz – Gesäß anspannen', 'Knie zeigen in Richtung der Fußspitzen'],
    breathing: 'Beim Hochdrücken der Hüfte ausatmen, beim Absenken einatmen.',
    phaseCues: { lift: 'Hüfte hoch, Po fest anspannen', lower: 'Hüfte langsam absenken' },
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'quads'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'beginner',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 12,
  },
  {
    id: 'step-ups',
    name: 'Step-ups',
    aliases: ['step up', 'step ups', 'aufsteiger', 'auf die bank steigen', 'bank steigen'],
    description: 'Einbeiniges Aufsteigen auf die Bank – kräftigt Beine und Gesäß und schult das Gleichgewicht.',
    instructions:
      'Vor der quer stehenden Bank stehen, die Kurzhanteln hängen seitlich. Einen Fuß vollständig auf die Bank setzen. ' +
      'Über die Ferse dieses Beins nach oben drücken, bis du aufrecht auf der Bank stehst, und den hinteren Fuß ' +
      'dazustellen. Mit demselben Fuß kontrolliert wieder absteigen. Erst alle Wiederholungen mit einem Bein, dann ' +
      'wechseln.',
    formCues: ['Aus dem vorderen Bein drücken, nicht abspringen', 'Knie über dem Fuß, nicht nach innen', 'Nur auf einer stabilen Bank, die nicht kippt'],
    breathing: 'Beim Aufsteigen ausatmen, beim Absteigen einatmen.',
    phaseCues: { lift: 'Über das vordere Bein hochdrücken', lower: 'Kontrolliert absteigen' },
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    category: 'strength',
    equipment: 'dumbbell',
    bench: 0,
    difficulty: 'intermediate',
    usesWeight: true,
    defaultSets: 3,
    defaultReps: 10,
  },
]

/**
 * Order in the catalog, the picker and the tracker's suggestions: most worth doing first, i.e. a
 * big training effect for little technique. Easy staples lead (one per body region), then the
 * basic compound lifts, then isolation and accessory work, and the advanced exercises close the
 * list. A new exercise must be placed here (a test checks the list matches the catalog).
 */
export const CATALOG_ORDER = [
  // Easy and effective: learned in minutes, train a lot.
  'bicep-curls',
  'one-arm-dumbbell-row',
  'lunges',
  'lateral-raises',
  // Basic compound lifts: a little more technique, the most effect.
  'wide-grip-bench-press',
  'squats',
  'military-press',
  'romanian-deadlift',
  'bent-over-row',
  'push-ups',
  // Isolation and accessory exercises.
  'butterflies',
  'overhead-triceps-extension',
  'hammer-curls',
  'reverse-flys',
  'crunches',
  'close-grip-bench-press',
  'front-raises',
  'russian-twists',
  'calf-raises',
  // With an adjustable bench: the staples of a home bench first, then the isolation work.
  'chest-supported-row',
  'incline-dumbbell-press',
  'seated-shoulder-press',
  'hip-thrust',
  'incline-curls',
  'step-ups',
  'dumbbell-pullover',
  'lying-triceps-extension',
  'incline-dumbbell-fly',
  'concentration-curls',
  // More coordination, then the advanced exercises.
  'arnold-press',
  'thrusters',
  'bulgarian-split-squat',
  'renegade-rows',
  'diamond-push-ups',
  'pike-push-ups',
  'v-ups',
] as const

export type ExerciseId = (typeof CATALOG_ORDER)[number]

/** The language-dependent part of an exercise. */
export type ExerciseText = Pick<Exercise, 'name' | 'description' | 'instructions' | 'formCues' | 'breathing' | 'phaseCues'> & {
  /** Extra search keywords in that language. */
  aliases?: string[]
}

const catalogRank = (id: string) => {
  const rank = (CATALOG_ORDER as readonly string[]).indexOf(id)
  return rank === -1 ? CATALOG_ORDER.length : rank
}

const normalize = (terms: string[]) => [...new Set(terms.map((term) => term.toLowerCase().trim()).filter(Boolean))]

const englishText = (id: string): ExerciseText | undefined => EXERCISE_TEXTS_EN[id as ExerciseId]

/**
 * The catalog in one language. Search finds an exercise by its name in either language, so a
 * German name still works in the English app and the other way round.
 */
function buildCatalog(locale: Locale): Exercise[] {
  return DEFINITIONS.map(({ aliases, ...definition }) => {
    const english = englishText(definition.id)
    const text = locale === 'en' && english ? english : definition
    return {
      ...definition,
      name: text.name,
      description: text.description,
      instructions: text.instructions,
      formCues: text.formCues,
      breathing: text.breathing,
      phaseCues: text.phaseCues,
      searchTerms: normalize([text.name, definition.name, ...aliases, ...(english ? [english.name, ...(english.aliases ?? [])] : [])]),
    }
  }).sort((a, b) => catalogRank(a.id) - catalogRank(b.id) || a.name.localeCompare(b.name, locale))
}

const catalogs = new Map<Locale, { list: Exercise[]; byId: Map<string, Exercise> }>()

function catalogFor(locale: Locale) {
  let catalog = catalogs.get(locale)
  if (!catalog) {
    const list = buildCatalog(locale)
    catalog = { list, byId: new Map(list.map((exercise) => [exercise.id, exercise])) }
    catalogs.set(locale, catalog)
  }
  return catalog
}

/**
 * All exercises in catalog order (see `CATALOG_ORDER`), in the current language. The array is
 * the same object until the language changes, so it can serve as a memo dependency.
 */
export const getExercises = (locale: Locale = getLocale()) => catalogFor(locale).list

/** Number of exercises in the catalog (the same in every language). */
export const EXERCISE_COUNT = DEFINITIONS.length

/** Looks up a catalog exercise; `undefined` only for IDs that were removed from the catalog. */
export const getExercise = (id: string, locale: Locale = getLocale()) => catalogFor(locale).byId.get(id)

/**
 * The exercise's name in the current language. Logged entries store the name they were logged
 * with, which is only the fallback for exercises no longer in the catalog.
 */
export const exerciseName = (exerciseId: string, storedName: string) => getExercise(exerciseId)?.name ?? storedName
