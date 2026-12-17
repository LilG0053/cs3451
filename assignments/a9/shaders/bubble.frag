#version 330 core

/*default camera matrices. do not modify.*/
layout(std140) uniform camera
{
    mat4 projection;	/*camera's projection matrix*/
    mat4 view;			/*camera's view matrix*/
    mat4 pvm;			/*camera's projection*view*model matrix*/
    mat4 ortho;			/*camera's ortho projection matrix*/
    vec4 position;		/*camera's position in world space*/
};

/* set light ubo. do not modify.*/
struct light
{
	ivec4 att;
	vec4 pos; // position
	vec4 dir;
	vec4 amb; // ambient intensity
	vec4 dif; // diffuse intensity
	vec4 spec; // specular intensity
	vec4 atten;
	vec4 r;
};
layout(std140) uniform lights
{
	vec4 amb;
	ivec4 lt_att; // lt_att[0] = number of lights
	light lt[4];
};

uniform samplerCube skybox;

in vec3 terrain_position;
/*input variables*/
in vec3 vtx_position;           // world space position on the proxy mesh
flat in vec3 sph_center;        // sphere center in world space
flat in float sph_radius;       // sphere radius in world space

/*output variables*/
out vec4 frag_color;

uniform float iTime;            // seconds, set by the framework (animates the film colors)

// Soap bubble: a very thin film of soapy water (1.33) with air (1.0) on both sides
const float N_AIR  = 1.0;
const float N_FILM = 1.33;

// Film thickness in nanometers. Real bubbles are a few hundred nm, thinner at the top
// (gravity drains the soap down). The thickness is what sets the rainbow colors.
const float FILM_THICK_TOP    = 150.0;
const float FILM_THICK_BOTTOM = 450.0;

struct Ray
{
    vec3 ori;                       /* ray origin */
    vec3 dir;                       /* ray direction */
};

struct Sphere
{
    vec3 ori;                       /* sphere origin */
    float r;                        /* sphere radius */
    int matId;                      /* sphere material ID */
};

struct Hit
{
    float t;                        /* ray parameter t for the intersect */
    vec3 p;                         /* intersect position */
    vec3 normal;                    /* intersect normal */
    int matId;                      /* intersect object's material ID */
};

struct Plane 
{
    vec3 n;                         /* plane normal */
    vec3 p;                         /* plane point (a point that is on the plane) */
    int matId;                      /* plane material ID */
};


const Hit noHit = Hit(-1.0, vec3(0), vec3(0), -1);

// From terrain
vec2 hash2(vec2 v)
{
	const vec2 k = vec2(0.3183099, 0.3678794);
    v = v * k + k.yx;
    return -1.0 + 2.0 * fract(16.0 * k * fract(v.x * v.y * (v.x + v.y)));
}

float perlin_noise(vec2 v)
{
	// Your implementation starts here

    float noise = 0;
    vec2 i = floor(v);
    vec2 f = fract(v);
    vec2 m = f * f * (3.0 - 2.0 * f);

    noise = mix(mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)), dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), m.x), mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), m.x), m.y);
	// Your implementation ends here
    return noise;
}

float noiseOctave(vec2 v, int num)
{
    float sum = 0;
	// Your implementation starts here
    for(int i = 0; i < num; i++)
    {
        sum += pow(2, -1 * i) * perlin_noise(pow(2, i) * v);
    }
	// Your implementation ends here
    return sum;
}

float height(vec2 v)
{
    float h = 0;
	// Your implementation starts here
    // Height increases away from center (2.5), low octave for rolling hills
	float d = length(v - vec2(2.5, 2.5));
    float amp = mix(0.05, 0.7, smoothstep(0.01, 3.0, d));
    h = noiseOctave(v * 0.6, 1);
    h = h * 0.5 + 0.5;
    return amp * h;
}

// End terrain

Hit hitSphere(const Ray r, const Sphere s)
{
    Hit hit = noHit;

    /* your implementation starts */
    // A is d^2, in this case dot with itself
    float A = dot(r.dir, r.dir);
    float B = 2 * (dot(r.ori, r.dir) - dot(s.ori, r.dir));
    float C = (dot(r.ori, r.ori) + dot(s.ori, s.ori) - 2 * dot(r.ori, s.ori) - pow(s.r, 2));

    float delta = pow(B, 2) - 4 * A * C;
    if (delta < 0) {
        return noHit;
    }
    float t = (-B - sqrt(delta)) / (2 * A);
    if (t < 0) {
        return noHit;
    }
    // Calculate hit point by t along dir
    vec3 hitP = r.ori + r.dir * t;
    // Calculate normal by vector from center to hitpoint
    vec3 normal = normalize(hitP - s.ori);
	/* your implementation ends */

    hit = Hit(t, hitP, normal, s.matId);
	return hit;
}

//// Terrain placement: MUST match the terrain's Set_Model_Matrix(t * s * r) in main.cpp

// World (x, z) -> the 2D point height() expects
vec2 terrainLocal(vec2 worldXZ)
{
    return vec2((worldXZ.x + 50.0) / 20.0, (50.0 - worldXZ.y) / 20.0);
}

// Is this world (x, z) on the terrain patch?
bool onTerrain(vec2 worldXZ)
{
    vec2 v = terrainLocal(worldXZ);
    return v.x >= 0.025 && v.x <= 5.0 && v.y >= 0.025 && v.y <= 5.0;
}

// Terrain surface height in world space at world (x, z)
float terrainHeight(vec2 worldXZ)
{
    return 20.0 * height(terrainLocal(worldXZ)) - 3.0;
}

// Same as compute_normal() in terrain.frag (local terrain space)
vec3 compute_normal(vec2 v, float d)
{
	vec3 v1 = vec3(v.x + d, v.y, height(vec2(v.x + d, v.y)));
	vec3 v2 = vec3(v.x - d, v.y, height(vec2(v.x - d, v.y)));
	vec3 v3 = vec3(v.x, v.y + d, height(vec2(v.x, v.y + d)));
	vec3 v4 = vec3(v.x, v.y - d, height(vec2(v.x, v.y - d)));
	return normalize(cross(v1 - v2, v3 - v4));
}

// World-space terrain normal at world (x, z): local (x, y, z) -> world (x, z, -y)
vec3 terrainNormal(vec2 worldXZ)
{
    vec3 n = compute_normal(terrainLocal(worldXZ), 0.01);
    return normalize(vec3(n.x, n.z, -n.y));
}

/////////////////////////////////////////////////////
//// Two flat planes that sandwich every hill (world y).
//// height() is between 0 and 0.7, so world y = 20 * height - 3 is between -3 and 11.
//// A little margin so no hilltop pokes out of the slab.
/////////////////////////////////////////////////////
const float TERRAIN_MIN_Y = -3.1;   // bottom plane: lowest ground
const float TERRAIN_MAX_Y = 11.5;   // top plane: above the tallest hill
const float TERRAIN_FAR   = 200.0;  // never march further than this along a ray
const float TERRAIN_STEP  = 0.75;   // march step length (world units); smaller = fewer missed hilltops
const int   TERRAIN_STEPS = 270;    // max steps: 270 * 0.75 covers TERRAIN_FAR
const int   TERRAIN_REFINE = 8;     // binary-search halvings after a crossing

// Ray parameter t where the ray crosses a plane (same formula as hitPlane in a7)
float planeT(const Ray r, const Plane pl)
{
    return dot(pl.p - r.ori, pl.n) / dot(r.dir, pl.n);
}

// Is the point under the ground? (your check from the plane version)
bool belowTerrain(vec3 p)
{
    return onTerrain(p.xz) && terrainHeight(p.xz) > p.y;
}

/////////////////////////////////////////////////////
//// Ray-terrain intersection
//// 1. Intersect the two planes to find the stretch of the ray that is inside the slab
//// 2. March along that stretch until a sample is under the ground
//// 3. Binary search between the last point above and the first point below
/////////////////////////////////////////////////////
Hit hitTerrain(const Ray r)
{
    //// Step 1: where does the ray enter and leave the slab?
    Plane bottom = Plane(vec3(0, 1, 0), vec3(0, TERRAIN_MIN_Y, 0), 0);
    Plane top    = Plane(vec3(0, 1, 0), vec3(0, TERRAIN_MAX_Y, 0), 0);

    float tEnter, tExit;
    if (abs(r.dir.y) < 1e-6) {
        // horizontal ray: it is either inside the slab the whole way, or never
        if (r.ori.y < TERRAIN_MIN_Y || r.ori.y > TERRAIN_MAX_Y)
            return noHit;
        tEnter = 0.0;
        tExit  = TERRAIN_FAR;
    } else {
        float tBottom = planeT(r, bottom);
        float tTop    = planeT(r, top);
        tEnter = max(min(tBottom, tTop), 0.0);   // ray may start inside the slab
        tExit  = min(max(tBottom, tTop), TERRAIN_FAR);
    }
    if (tExit <= tEnter)
        return noHit;                           // slab is behind the ray or missed

    // Fixed step length: long, shallow rays get more steps instead of bigger ones,
    // so they can't hop over hilltops (that's what caused the striped bands)
    float dt = TERRAIN_STEP;
    float tAbove = tEnter;                      // last t known to be above ground
    for (int i = 1; i <= TERRAIN_STEPS; i++) {
        float t = tEnter + float(i) * dt;
        if (t > tExit) break;                   // left the slab
        if (belowTerrain(r.ori + t * r.dir)) {

            float lo = tAbove, hi = t;
            for (int j = 0; j < TERRAIN_REFINE; j++) {
                float mid = 0.5 * (lo + hi);
                if (belowTerrain(r.ori + mid * r.dir)) hi = mid; else lo = mid;
            }

            vec3 hitP = r.ori + hi * r.dir;
            return Hit(hi, hitP, terrainNormal(hitP.xz), 0);
        }
        tAbove = t;
    }
    return noHit;                               // went through the slab without touching ground
}

// Terrain material: MUST match the Set_Ka/Kd/Ks/Shininess calls on the terrain in main.cpp
const vec3  TERRAIN_KA = vec3(0.1);
const vec3  TERRAIN_KD = vec3(0.9);
const vec3  TERRAIN_KS = vec3(0.01);
const float TERRAIN_SHININESS = 128.0;

// Same look as shading_terrain() in terrain.frag. e = where the ray came from.
vec3 shadeTerrain(Hit h, vec3 e)
{
    light li = lt[0];
    vec3 n = h.normal;
    vec3 v = normalize(e - h.p);
    vec3 l = normalize(li.pos.xyz - h.p);
    vec3 rf = normalize(reflect(-l, n));

    vec3 color = TERRAIN_KA * li.amb.rgb
               + TERRAIN_KD * li.dif.rgb * max(0.0, dot(n, l))
               + TERRAIN_KS * li.spec.rgb * pow(max(dot(v, rf), 0.0), TERRAIN_SHININESS);

    float localHeight = height(terrainLocal(h.p.xz));
    float hh = clamp(localHeight + 0.8, 0.0, 1.0);
    vec3 emissiveColor = mix(vec3(.4, .9, .2), vec3(.4, .8, .2), hh);

    return color * emissiveColor;
}

// Must look up and color the sky exactly like skybox.frag, or the bubble's sky won't match the background
vec3 sky(vec3 d)
{
    vec3 color = texture(skybox, d).rgb;

    // boost saturation (same as skybox.frag)
    const float saturation = 3;
    float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(gray), color, saturation), 0.0, 1.0);
}

/////////////////////////////////////////////////////
//// What a ray leaving the bubble sees: the terrain if it hits it, otherwise the sky
/////////////////////////////////////////////////////
vec3 traceScene(Ray r)
{
    Hit h = hitTerrain(r);
    float boost = 1.2;
    if (h.t > 0.0)
        return boost * shadeTerrain(h, r.ori);
    return boost * sky(r.dir);
}

//// Fresnel approximation
//// I: unit incident direction, N: unit normal facing against I
//// n1: index the ray travels in, n2: index it enters
//// Returns the fraction of light reflected (the rest is transmitted)
/////////////////////////////////////////////////////
float fresnel(vec3 I, vec3 N, float n1, float n2)
{
    float cosI = clamp(-dot(I, N), 0.0, 1.0);
    float eta = n1 / n2;
    float sin2T = eta * eta * (1.0 - cosI * cosI);
    if (sin2T > 1.0)
        return 1.0;                                 // total internal reflection

    // Going into a lower index, Schlick must use the transmitted angle
    float c = (n1 <= n2) ? cosI : sqrt(1.0 - sin2T);
    float r0 = (n1 - n2) / (n1 + n2);
    r0 *= r0;
    return r0 + (1.0 - r0) * pow(1.0 - c, 5.0);
}

/////////////////////////////////////////////////////
//// Thin-film interference: how strongly the film reflects each color
/////////////////////////////////////////////////////
vec3 filmColor(float d, float cosT)
{
    const vec3 wavelength = vec3(550.0, 500.0, 475.0);     // red, green, blue (nm)
    vec3 phase = 4.0 * 3.14159265 * N_FILM * d * cosT / wavelength;
    vec3 interference = 0.8 - 0.5 * cos(phase);            // 0 = cancels, 1 = adds up
    return 1. * interference;                             // average 1: tint, not darken
}

void main()
{
    //// Primary ray: from the eye through this pixel's point on the proxy mesh
    Ray primaryRay = Ray(position.xyz, normalize(vtx_position - position.xyz));

    //// Only shade with the near half of the mesh. The far half covers the same pixels,
    //// and drawing both would blend the bubble on twice (the darker disc).
    if (dot(vtx_position - sph_center, primaryRay.dir) > 0.0)
        discard;

    //// Ray-sphere intersection with the true (analytic) sphere
    Sphere s = Sphere(sph_center, sph_radius, 1);
    Hit hit = hitSphere(primaryRay, s);
    if (hit.t < 0.0)
        discard;                                    // proxy pixel outside the true sphere

    vec3 I = primaryRay.dir;                        // incident direction
    vec3 N = hit.normal;                            // outward normal, faces against I

    //// How much light the film reflects (kr) vs lets through (kt)
    //// A thin film has two surfaces, so it reflects about twice what one surface does
    float F  = fresnel(I, N, N_AIR, N_FILM);
    float kr = 2.0 * F / (1.0 + F);
    float kt = 1.0 - kr;

    //// Light that goes through a thin film comes out going the SAME direction
    //// (it bends in, then bends back out), so there is no refraction to trace:
    //// the see-through part is just the real scene behind the bubble, drawn by blending.

    //// Film thickness at this spot: thin at the top, thick at the bottom,
    //// plus slowly swirling noise so the colors move like a real bubble
    vec3 local = (hit.p - sph_center) / sph_radius;            // -1..1 on the sphere

    //// Per-bubble random numbers: hash the bubble's center, so every bubble gets
    //// its own (but steady) values. hash2() returns two numbers in -1..1.
    vec2 seed  = hash2(sph_center.xz + 0.37 * sph_center.y);
    vec2 seed2 = hash2(seed * 17.0 + 3.1);

    vec2 noiseOffset = 50.0 * seed;                 // a different patch of noise per bubble
    float swirlSpeed = 0.10 + 0.08 * seed2.x;       // some bubbles swirl faster
    vec2 swirlDir = normalize(vec2(seed2.y, 1.0));  // and in slightly different directions

    float swirl = noiseOctave(local.xz * 2.0 + noiseOffset + swirlDir * iTime * swirlSpeed + local.y, 3);
    float d = mix(FILM_THICK_BOTTOM, FILM_THICK_TOP, local.y * 0.5 + 0.5) + 150.0 * swirl;

    float cosI = max(dot(-I, N), 0.0);
    float cosT = sqrt(1.0 - (1.0 - cosI * cosI) / (N_FILM * N_FILM));  // angle inside the film

    //// Reflection: what the mirror direction sees, tinted by the film colors
    vec3 R = reflect(I, N);
    //= Split the film effect into two parts:
    ////   strength = how much it reflects overall (cancelling = weaker reflection)
    //=   tint     = which colors it reflects (the rainbow), with brightness taken out
    //// Weak reflection must make the bubble MORE SEE-THROUGH, not darker,
    //// so strength goes into alpha and only the tint goes into the color.
    vec3 film = filmColor(d, cosT);
    float filmStrength = dot(film, vec3(1.0 / 3.0));
    vec3 filmTint = film / max(filmStrength, 0.001);

    vec3 reflectCol = traceScene(Ray(hit.p, R)) * filmTint;

    vec3 toLight = normalize(lt[0].pos.xyz - hit.p);
    float highlight = pow(max(dot(R, toLight), 0.0), 400.0);

    vec3 resultCol = reflectCol + highlight;
    float alpha = clamp(kr * filmStrength + highlight, 0.0, 1.0);

    frag_color = vec4(resultCol, alpha);
}
