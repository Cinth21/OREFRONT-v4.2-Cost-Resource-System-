package com.student.orefront;

import java.util.*;

/** Single authoritative, deterministic economy catalog shared by AI, offline and LAN. */
public final class GameCosts {
    private GameCosts(){}
    public static final class Cost {
        public final int gold, oil, iron, energy, seconds;
        public Cost(int gold,int oil,int iron,int energy,int seconds){
            this.gold=gold;this.oil=oil;this.iron=iron;this.energy=energy;this.seconds=seconds;
        }
        public boolean affordable(GameCore.Player p){return p!=null&&p.gold>=gold&&p.oil>=oil&&p.iron>=iron&&p.energy>=energy;}
        public String missing(GameCore.Player p){if(p==null)return "Player unavailable";
            ArrayList<String> out=new ArrayList<>();
            if(p.gold<gold)out.add("Gold "+(gold-p.gold));
            if(p.iron<iron)out.add("Iron "+(iron-p.iron));
            if(p.oil<oil)out.add("Oil "+(oil-p.oil));
            if(p.energy<energy)out.add("Energy "+(energy-p.energy));
            return String.join(", ",out);
        }
    }
    public static final class Item {
        public final String name,description,ability,prerequisite;
        public final int hp,damage;
        public final Cost cost;
        Item(String name,String desc,String ability,String prerequisite,int hp,int damage,Cost cost){
            this.name=name;this.description=desc;this.ability=ability;this.prerequisite=prerequisite;
            this.hp=hp;this.damage=damage;this.cost=cost;
        }
    }
    private static final LinkedHashMap<String,Item> BUILD=new LinkedHashMap<>(),UNIT=new LinkedHashMap<>();
    private static void b(String key,String description,String ability,int g,int o,int i,int e,int seconds){
        BUILD.put(key,new Item(key,description,ability,"",110,0,new Cost(g,o,i,e,seconds)));
    }
    private static void u(String key,String description,String ability,String requirement,int hp,int damage,int g,int o,int i,int e,int seconds){
        UNIT.put(key,new Item(key,description,ability,requirement,hp,damage,new Cost(g,o,i,e,seconds)));
    }
    static {
        // The original v4.1 economic prices are retained unchanged. Time is a new v4.2 rule.
        b("MINE","Extracts Gold and Iron from the frontier.","+12 Gold and +10 Iron every economy pulse",100,20,70,15,10);
        b("REFINERY","Processes fuel for armored and air units.","+15 Oil every economy pulse",110,0,90,10,12);
        b("GENERATOR","Produces additional power supplies.","+15 Energy every economy pulse",90,30,70,0,10);
        b("BARRACKS","Trains infantry for ground control.","Unlocks Soldier recruitment",130,35,110,30,15);
        b("FACTORY","Manufactures armored vehicles.","Unlocks Tank recruitment",170,100,180,55,20);
        b("AIRFIELD","Deploys aircraft for aerial attacks.","Unlocks Aircraft recruitment",220,145,170,95,24);
        b("TURRET","Automated close-range base defense.","Range 3 • 9 damage, +6 per level",165,45,125,55,14);
        u("SOLDIER","Infantry for early capture and defense.","Captures sectors • Range 1","BARRACKS",52,10,65,10,35,10,6);
        u("TANK","Armored frontline assault vehicle.","Heavy armor • Range 2","FACTORY",100,16,120,80,120,20,12);
        u("AIRCRAFT","Fast aerial support and ranged attacks.","Flying unit • Range 3","AIRFIELD",65,13,135,105,70,90,15);
        u("HERO","Elite commander with strong attacks.","Unique per player • 20 base damage","BARRACKS",135,20,180,50,90,100,20);
    }
    public static Map<String,Item> buildings(){return Collections.unmodifiableMap(BUILD);}
    public static Map<String,Item> units(){return Collections.unmodifiableMap(UNIT);}
    public static Item building(String type){return BUILD.get(type);}
    public static Item unit(String type){return UNIT.get(type);}
    /** Existing building upgrade prices: level 1->2 uses factor 1, level 2->3 factor 2. */
    public static Cost buildingUpgrade(int fromLevel){if(fromLevel<1||fromLevel>=3)return null;
        return new Cost(90*fromLevel,25*fromLevel,80*fromLevel,35*fromLevel,10+6*fromLevel);
    }
    /** New unit upgrade cost schedule; deterministic and identical for all players. */
    public static Cost unitUpgrade(int fromLevel){if(fromLevel<1||fromLevel>=3)return null;
        return new Cost(70*fromLevel,20*fromLevel,65*fromLevel,25*fromLevel,8+5*fromLevel);
    }
}
