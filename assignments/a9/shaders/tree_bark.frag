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

out vec4 frag_color;

//// Bark: a flat brown, very simple since not super visible

const vec3 BARK = vec3(0.33, 0.23, 0.14);

void main()
{
    vec3 n = normalize(vtx_normal);
    vec3 v = normalize(position.xyz - vtx_position);
    if (dot(n, v) < 0.0) n = -n; // thin branches: just light what side we see

    vec3 l = normalize(lt[0].pos.xyz - vtx_position);
    const float WRAP = 0.4;
    float diffuse = max((dot(n, l) + WRAP) / (1.0 + WRAP), 0.0);

    //// Sky light (same as basic.frag)
    const vec3 SKY_LIGHT    = vec3(0.45, 0.55, 0.70);
    const vec3 GROUND_LIGHT = vec3(0.20, 0.28, 0.12);
    vec3 sky_light = mix(GROUND_LIGHT, SKY_LIGHT, n.y * 0.5 + 0.5);

    vec3 color = BARK * (lt[0].amb.rgb + lt[0].dif.rgb * diffuse + 0.3 * sky_light);   // 0.3: about as bright as before
    frag_color = vec4(color, 1.0);
}
