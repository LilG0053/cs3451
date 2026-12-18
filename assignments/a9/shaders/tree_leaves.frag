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

in vec3 vtx_normal;
in vec3 vtx_position;
in vec3 vtx_model_position;
in vec2 vtx_uv;
in vec3 vtx_canopy_normal;
flat in float vtx_leaf_rand; // one random number per leaf (from tree.vert)

uniform samplerCube skybox; /* bound automatically by the framework */

out vec4 frag_color;

// LEAVES
// LEAVES
// LEAVES
// LEAVES

uniform vec3 ka; // xyz: center of the leaves bounding box
uniform vec3 kd; // xyz: half-size of the leaves bounding box
uniform vec3 ks; // x -> tree height (= highest leaf), y -> lowest leaf

vec3 sky(vec3 d)
{
    vec3 color = texture(skybox, d).rgb;
    const float saturation = 3; // same as skybox.frag
    float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(gray), color, saturation), 0.0, 1.0);
}

// Is this point inside the leaf? is basically what we r solving
bool leafMask(vec2 uv)
{
    float x = uv.x * 2.0 - 1.0; // -1 - 1 across
    float t = uv.y; // 0 = stem end, 1 = tip
    // cuts out oval, see report for details, but essentially I tried some stuff and got:
    // https://www.desmos.com/calculator/mzlaj23wr5
    // you can see the outlines are the shape of a leaf thats really rough
    float width = 0.9 * pow(sin(3.14159265 * clamp(t, 0.0, 1.0)), 0.75) * (1.0 - 0.25 * t);
    return abs(x) < width;
}

void main()
{
    if (!leafMask(vtx_uv)) discard;

    vec3 v = normalize(position.xyz - vtx_position);
    vec3 l = normalize(lt[0].pos.xyz - vtx_position);

    vec3 fn = normalize(vtx_normal);
    if (!gl_FrontFacing) fn = -fn; // two sided
    vec3 cn = normalize(vtx_canopy_normal);
    vec3 n = normalize(mix(fn, cn, 0.75));


    //// deep green color low in the canopy, lime at the top, a bit of per-leaf variety
    float h = clamp((vtx_model_position.y - ks.y) / (ks.x - ks.y), 0.0, 1.0);
    vec3 deep = vec3(0.04, 0.30, 0.07);
    vec3 bright = vec3(0.42, 0.82, 0.10);
    vec3 base = mix(deep, bright, clamp(0.75 * h + 0.35 * (vtx_leaf_rand - 0.3), 0.0, 1.0));

    //// Leaves deep inside get less light
    float depth = length((vtx_model_position - ka) / kd);
    float occlusion = mix(0.35, 1.0, smoothstep(0.2, 1.0, depth));


    // makes shadow side not "black", but instead fade: https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-16-real-time-approximations-subsurface-scattering
    //     float diffuse = max(0, dot(L, N));
// float wrap_diffuse = max(0, (dot(L, N) + wrap) / (1 + wrap));
    const float WRAP = 0.5;
    float diffuse = max((dot(n, l) + WRAP) / (1.0 + WRAP), 0.0);




    //// Sun glowing through the leaves when it's behind them
    float through = pow(max(dot(-v, l), 0.0), 4.0) * 0.6;
    vec3 glow = vec3(0.55, 0.85, 0.15) * through;

    //// Glossy bit on the actual leaf surface
    vec3 hv = normalize(l + v);
    float spec = pow(max(dot(fn, hv), 0.0), 48.0) * 0.35;

    //// Sky-colored rim around the silhouette
    float rim = pow(1.0 - max(dot(cn, v), 0.0), 3.0);
    vec3 rimColor = sky(reflect(-v, n)) * rim * 0.35;

    vec3 color = base * (lt[0].amb.rgb + lt[0].dif.rgb * diffuse) * occlusion + glow * occlusion + lt[0].spec.rgb * spec * occlusion + rimColor;

    frag_color = vec4(color, 1.0);
}
