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

/*input variables (from basic.vert)*/
in vec3 vtx_normal;         // vtx normal in world space
in vec3 vtx_position;       // vtx position in world space

uniform vec3 ka;            /* object material ambient */
uniform vec3 kd;            /* object material diffuse: the glass tint */
uniform vec3 ks;            /* object material specular */
uniform float shininess;    /* object material shininess */

uniform samplerCube skybox; /* bound automatically by the framework */

/*output variables*/
out vec4 frag_color;

/////////////////////////////////////////////////////
//// Window glass
//// Glass looks shiny because it reflects its surroundings like a dim mirror,
//// not because of one highlight. So: reflect the view ray, look up the sky there,
//// and mix it over the dark tinted glass using Fresnel (more mirror-like at
//// glancing angles, more see-into-the-tint when looked at head-on).
/////////////////////////////////////////////////////

// How mirror-like the glass is head-on. Plain glass is ~0.04; office tower glass
// is coated to reflect much more, which is what makes it read as "glassy".
const float MIN_REFLECT = 0.35;

// Same lookup + saturation boost as skybox.frag, so reflections match the background
vec3 sky(vec3 d)
{
    vec3 color = texture(skybox, d).rgb;
    const float saturation = 3;
    float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(gray), color, saturation), 0.0, 1.0);
}

void main()
{
    vec3 e = position.xyz;              //// eye position
    vec3 p = vtx_position;              //// surface position
    vec3 n = normalize(vtx_normal);     //// normal vector

    vec3 I = normalize(p - e);          //// view ray: eye -> surface
    vec3 R = reflect(I, n);             //// mirror direction

    //// Fresnel (Schlick): reflection grows toward 1 at glancing angles
    float cosI = max(dot(-I, n), 0.0);
    float F = MIN_REFLECT + (1.0 - MIN_REFLECT) * pow(1.0 - cosI, 5.0);

    vec3 base = ka + kd * 0.35;

    //// Mirror the sky over the tint
    vec3 color = mix(base, sky(R), F);

    //// Sun glint: Phong highlight on top (the sun's sharp reflection)
    for (int i = 0; i < lt_att[0]; i++) {
        vec3 l = normalize(lt[i].pos.xyz - p);
        color += ks * lt[i].spec.rgb * pow(max(dot(R, l), 0.0), shininess);
    }

    frag_color = vec4(color, 1.0);
}
