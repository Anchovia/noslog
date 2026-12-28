import {
    Apple,
    AudioLines,
    AudioWaveform,
    Bell,
    BookMarked,
    BookOpen,
    Cake,
    CalendarDays,
    Castle,
    Cat,
    Church,
    ClipboardCheck,
    CloudRain,
    Coffee,
    Crown,
    Disc3,
    Dog,
    DoorOpen,
    Drama,
    Feather,
    Flame,
    FlameKindling,
    Flower,
    Flower2,
    Gauge,
    Gem,
    Ghost,
    Gift,
    GraduationCap,
    HandGrab,
    Heart,
    HeartHandshake,
    History,
    House,
    KeyboardMusic,
    Layers,
    Leaf,
    Link2,
    type LucideIcon,
    Medal,
    MessageSquare,
    MonitorPlay,
    Moon,
    MoonStar,
    Mountain,
    Music,
    Palette,
    PawPrint,
    Piano,
    Shapes,
    Signal,
    Signature,
    Skull,
    Snowflake,
    Sparkles,
    Star,
    Sun,
    Swords,
    Telescope,
    ThumbsUp,
    TrainFront,
    Trash2,
    TreePine,
    TrendingUp,
    Trophy,
    Truck,
    Tv,
    Utensils,
    Zap,
} from "lucide-react";

import { cn } from "@/lib/cn";

/** 업적 그림은 사이트가 쓰는 Lucide 아이콘에서 고릅니다. 새 그림을 그리지 않습니다. */
const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
    "s-rank": Star,
    "score-990k": Gem,
    "full-combo": Link2,
    pianist: Crown,
    "real-s-rank": Flame,
    "basic-grade": TrendingUp,
    "category-bm": Disc3,
    "category-org": Sparkles,
    "category-cljz": Piano,
    "category-var": Shapes,
    "exam-basic": GraduationCap,
    "exam-recital": Music,
    opinion: MessageSquare,
    helpful: ThumbsUp,
    "pattern-evaluation": ClipboardCheck,
    chopin: Feather,
    beethoven: Zap,
    bach: Church,
    mozart: Drama,
    rachmaninoff: HandGrab,
    impressionism: Palette,
    nutcracker: Gift,
    "piano-school": BookOpen,
    "four-seasons": CalendarDays,
    spring: Flower2,
    summer: Sun,
    autumn: Leaf,
    winter: Snowflake,
    christmas: TreePine,
    halloween: Ghost,
    "nostalgia-trilogy": BookMarked,
    nostos: House,
    finale: Swords,
    "hard-normal": Gauge,
    sakuzyo: Trash2,
    "waltz-dogs-cat": PawPrint,
    flower: Flower,
    mei: Moon,
    sasoribi: FlameKindling,
    "bemani-symphony": AudioWaveform,
    "memorial-50th": Cake,
    undertale: Heart,
    touhou: MoonStar,
    hinabita: Coffee,
    stars: Telescope,
    rain: CloudRain,
    cats: Cat,
    food: Utensils,
    keyboard: KeyboardMusic,
    "all-difficulty": Layers,
    "level-ladder": Signal,
    "revived-opinion": History,
    "garbage-truck": Truck,
    "sports-day": Medal,
    "cartoon-classics": Tv,
    organ: AudioLines,
    "last-stop": TrainFront,
    "fate-motif": DoorOpen,
    wedding: HeartHandshake,
    megalovania: Skull,
    "bad-apple": Apple,
    "scarlet-sisters": Castle,
    marasy: MonitorPlay,
    wakhmaninov: Signature,
    "grand-slam": Trophy,
    "demon-kings": Mountain,
    bells: Bell,
    "minute-waltz": Dog,
};

/** 단계 숫자 알약입니다. 로마 숫자 I부터 V까지 씁니다. */
export const TIER_NUMERALS = ["", "I", "II", "III", "IV", "V"];

/**
 * 업적 육각의 테두리는 동, 은, 금, 플래티넘, 다이아 순이고 못 얻은 단계는 금속 색에 투명도 0.5를 줍니다.
 * `size="row"`는 목록 48에 단계 숫자 알약(색과 숫자 두 단서)을, `size="inline"`은 머리 한 줄 24(색만 쓰고 이름은 aria와 title)를,
 * `size="large"`는 배지 정보 창 64(단계는 제목의 로마 숫자가 말합니다)를 씁니다.
 * 글자와 이름은 부르는 쪽이 붙이고 여기는 그림만 그립니다.
 */
export default function AchievementHex({
    achievementKey,
    tier,
    size = "row",
    label,
    locked,
    className,
}: {
    achievementKey: string;
    /** 0은 아직 없다는 뜻입니다. */
    tier: number;
    size?: "row" | "inline" | "large";
    /** 접근 이름입니다. 주면 그림으로 읽고(title도 붙입니다) 없으면 옆 글자가 설명하는 장식으로 봅니다. */
    label?: string;
    /** 못 얻은 단계는 단계 금속 색을 투명도 0.5로 칠합니다. */
    locked?: boolean;
    className?: string;
}) {
    const Icon = ACHIEVEMENT_ICONS[achievementKey] ?? Star;
    return (
        <span
            className={cn("nl-achievement-hex", className)}
            data-size={size}
            data-tier={tier || undefined}
            data-locked={locked ? "" : undefined}
            role={label ? "img" : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
            title={label}
        >
            <Icon aria-hidden className="nl-achievement-hex__icon" />
            {size === "row" && tier ? (
                <span className="nl-achievement-hex__tier nl-metadata">
                    {TIER_NUMERALS[tier] ?? tier}
                </span>
            ) : null}
        </span>
    );
}
