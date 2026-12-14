#version 330 core

layout(std140) uniform camera
{
    mat4 projection;
    mat4 view;
    mat4 pvm;
    mat4 ortho;
    vec4 position;
};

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

uniform mat4 model;		/*model matrix*/

/*input variables*/
layout(location = 0) in vec4 pos;

/*output variables*/
out vec3 vtx_pos;		////vertex position in the world space

void main()
{
    vtx_pos = pos.xyz;
    vtx_pos.z = height(pos.xy);

    gl_Position = pvm * model * vec4(vtx_pos, 1.);
}