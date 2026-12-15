#version 330 core

/*default camera matrices. do not modify.*/
layout(std140) uniform camera {
    mat4 projection;	/*camera's projection matrix*/
    mat4 view;			/*camera's view matrix*/
    mat4 pvm;			/*camera's projection*view*model matrix*/
    mat4 ortho;			/*camera's ortho projection matrix*/
    vec4 position;		/*camera's position in world space*/
};

uniform mat4 model;
uniform float iTime;

/*input variables*/
layout(location = 0) in vec4 pos;			/*vertex position*/
layout(location = 1) in vec4 v_color;		/*vertex color*/
layout(location = 2) in vec4 normal;		/*vertex normal*/
layout(location = 3) in vec4 uv; 			/*vertex uv*/
layout(location = 4) in vec4 tangent;	    /*vertex tangent*/

/*output variables*/
out vec4 vtx_color;
out vec3 vtx_normal; // world space normal
out vec3 vtx_position; // world space position
out vec3 vtx_model_position; // model space position
out vec2 vtx_uv;
out vec3 vtx_tangent;
out vec3 terrain_normal; // terrain normal for lighting

// Reuse this from terrain to place grass blades 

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

vec3 compute_normal(vec2 v, float d)
{	
	vec3 normal_vector = vec3(0,0,0);
	vec3 v1 = vec3(v.x + d, v.y, height(vec2(v.x + d, v.y)));
	vec3 v2 = vec3(v.x - d, v.y, height(vec2(v.x - d, v.y)));
	vec3 v3 = vec3(v.x, v.y + d, height(vec2(v.x, v.y + d)));
	vec3 v4 = vec3(v.x, v.y - d, height(vec2(v.x, v.y - d)));
	
	normal_vector = normalize(cross(v1-v2, v3-v4));
	return normal_vector;
}

void main() {
    vec4 worldPos = model * vec4(pos.xyz, 1.);
    // copied from billboard
    // ! do not support non-uniform scale
    vec4 worldNormal = model * vec4(normal.xyz, 0.);
    vec4 worldTangent = model * vec4(tangent.xyz, 0.);

    // instancing
    const int GRASS_SIDE = 150;                       // GRASS_SIDE^2 must equal instance_count in main.cpp
    vec2 cell   = vec2(gl_InstanceID % GRASS_SIDE, gl_InstanceID / GRASS_SIDE);
    vec2 jitter = hash2(cell + 17.0) * 0.5;           // random nudge
    const float EDGE_MARGIN = 0.05;                   // plane units kept bare on each side (0.25 = 5 world units)
    vec2 plane  = EDGE_MARGIN + (cell + 0.5 + jitter) / float(GRASS_SIDE) * (5.0 - 2.0 * EDGE_MARGIN);

    // plane coords -> world, same mapping as the terrain's t*s*r in main.cpp
    vec3 center = vec3(20.0 * plane.x - 50.0,
                       20.0 * height(plane) - 3.0,
                       50.0 - 20.0 * plane.y);

    // billboard effect begin, https://community.khronos.org/t/opengl-billboard/108352
    vec3 noTransPos = mat3(model) * (pos.xyz - vec3(0.5, 0.0, 0.0)); // centered quad, no translation
    mat4 inverseViewMat = inverse(view);

    inverseViewMat[3].xyz = center;
    mat4 viewMat = view * inverseViewMat;
    // billboard effect end

    // sway effect, source https://www.thefrontdev.co.uk/how-to-animate-grass-and-alpha-clipped-grass-in-react-three-fiber-using-glsl
    float scaledNoise = 0.0190;
    float wind  = perlin_noise(plane * 3.0 + iTime * 0.3); 
    float phase = hash2(cell + 91.0).x * 6.2831853;  
    float sway  = (sin(iTime * 2.0 + phase) * 0.01 + wind * 0.1) * pos.y;
    
    noTransPos += vec3(sway, 0.0, 0.0);

    vtx_normal = normalize(worldNormal.xyz);
    vtx_model_position = pos.xyz;
    vtx_position = center + noTransPos;
    vtx_color = vec4(v_color.rgb, 1.);
    vtx_uv = uv.xy;
    vtx_tangent = worldTangent.xyz;
    // compute_normal() works in the terrain's own space (height along +z).
    // The terrain's t*s*r maps local (x, y, z) -> world (x, z, -y), so do the same to the normal.
    vec3 n = compute_normal(plane, 0.01);
    terrain_normal = normalize(vec3(n.x, n.z, -n.y));
    gl_Position = projection * viewMat * vec4(noTransPos.xyz, 1.); // billboard effect
}