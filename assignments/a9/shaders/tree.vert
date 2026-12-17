#version 330 core

/*default camera matrices. do not modify.*/
layout(std140) uniform camera {
    mat4 projection;	/*camera's projection matrix*/
    mat4 view;			/*camera's view matrix*/
    mat4 pvm;			/*camera's projection*view*model matrix*/
    mat4 ortho;			/*camera's ortho projection matrix*/
    vec4 position;		/*camera's position in world space*/
};

uniform float iTime;

//// Per-model shape (model space), measured by load_tree_model() in main.cpp
uniform vec3 ka;    // xyz: center of the leaves' bounding box
uniform vec3 kd;    // xyz: half-size of the leaves' bounding box
uniform vec3 ks;    // x: tree height (= highest leaf), y: lowest leaf, z: which model (0, 1, 2)

/*input variables*/
layout(location = 0) in vec4 pos;			/*vertex position*/
layout(location = 2) in vec4 normal;		/*vertex normal*/
layout(location = 3) in vec4 uv; 			/*vertex uv*/

/*output variables*/
out vec3 vtx_normal; // world space normal
out vec3 vtx_position; // world space position
out vec3 vtx_model_position; // model space position (before sway)
out vec2 vtx_uv;
out vec3 vtx_canopy_normal;
flat out float vtx_leaf_rand;

// Wind sway: the top bends, the base stays put. Trunk and leaves use this same shader, so the leaves stay attached to the branches.
const float SWAY_FRACTION = 0.016; // sway at the very top, as a fraction of the tree's height
const float SWAY_SPEED = 0.8;

// row of trees actually being formed, parameters are very straighforward
const float ROW_SEED = 7.0; // random no.
const float ROW_Z = -120.0; // center line of the band of rows
const int ROW_COUNT = 3; // rows
const float ROW_DEPTH = 7.0; // distance between neighboring rows
const float ROW_HALF_W = 66.0; // trees run from x = -66 to 66, can change if need be
const float ROW_SPACING = 6.0; // x distance between trees in one row
const float ROW_GAP = 12.0; // no trees within this x of the building's center line, PLEASE ADJUST @ETHAN if you want to add more buildings
const float JITTER_X = 2.0;
const float JITTER_Z = 2.5;

// spots per row (x from -66 to 66, ROW_SPACING apart) and models sharing them:
// 3 rows * 23 = 69 spots, each model draws every 3rd one (instance_count = 23 in main.cpp)
const int ROW_SPOTS = 23;
const int NUM_MODELS = 3;

// this is the best way that seemed easier, but basically, just a map of how tall the bases should be at...
const float BASE_Y[10] = float[10](13.0, 11.0, 9.0, 7.0, 6.0, 6.0, 7.0, 7.0, 6.0, 4.0);

// random number in 0..1 for this spot; k picks a different number for the same spot
float rand(int spot, float k)
{
    return fract(sin(float(spot) * 12.9898 + k * 78.233 + ROW_SEED) * 43758.5453);
}

void main() {
    // Which spot in the row this tree is
    int spot = gl_InstanceID * NUM_MODELS + int(ks.z);
    int row = spot / ROW_SPOTS;
    int col = spot % ROW_SPOTS;

    float x0 = -ROW_HALF_W + float(row % 2) * 0.5 * ROW_SPACING + float(col) * ROW_SPACING; // every other row fills the gaps of its neighbors
    float x = x0 + JITTER_X * (rand(spot, 1.0) * 2.0 - 1.0);
    float z = ROW_Z + (0.5 * float(ROW_COUNT - 1) - float(row)) * ROW_DEPTH + JITTER_Z * (rand(spot, 2.0) * 2.0 - 1.0);
    float tree_height = mix(6.5, 10.5, rand(spot, 3.0));
    float angle = rand(spot, 4.0) * 6.2831853;

    float base = clamp((x + 66.0) / 132.0 * 9.0, 0.0, 8.999);
    int i = int(base); // left
    float frac = base - float(i);
    float y = BASE_Y[i] * (1.0 - frac) + BASE_Y[i + 1] * frac;

    float scale = tree_height / ks.x;
    if (abs(x) < ROW_GAP || x0 > ROW_HALF_W) scale = 0.0; // keep the building's view clear, maybe we don't? building is very short rn so

    float c = cos(angle) * scale, s = sin(angle) * scale;
    mat4 m = mat4( c,   0.0,   -s,  0.0, // columns
                   0.0, scale, 0.0, 0.0,
                   s,   0.0,   c,   0.0,
                   x,   y,     z,   1.0);

    vec3 p = pos.xyz;
    float height = ks.x;
    float bend = pow(clamp(p.y / height, 0.0, 1.0), 2.0);
    float phase = float(spot) * 1.7;
    float sway = SWAY_FRACTION * height;
    p.x += sway * bend * sin(iTime * SWAY_SPEED + phase);
    p.z += 0.5 * sway * bend * sin(iTime * SWAY_SPEED * 1.3 + phase + 1.0);

    vec4 worldPos = m * vec4(p, 1.);
    vtx_normal = normalize(mat3(m) * normal.xyz);
    vtx_canopy_normal = normalize(mat3(m) * ((pos.xyz - ka) / (kd * kd)));
    vtx_model_position = pos.xyz;
    vtx_position = worldPos.xyz;
    vtx_uv = uv.xy;
    vtx_leaf_rand = fract(sin(dot(normal.xyz * 97.0 + float(spot) * 13.0, vec3(12.9898, 78.233, 37.719))) * 43758.5453);

    gl_Position = projection * view * worldPos;
}
