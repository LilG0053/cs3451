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

/*input variables*/
in vec3 vtx_normal; // vtx normal in world space
in vec3 vtx_position; // vtx position in world space
in vec3 vtx_model_position; // vtx position in model space
in vec4 vtx_color;
in vec2 vtx_uv;
in vec3 vtx_tangent;

uniform vec3 ka;            /* object material ambient */
uniform vec3 kd;            /* object material diffuse */
uniform vec3 ks;            /* object material specular */
uniform float shininess;    /* object material shininess */
/*output variables*/
out vec4 frag_color;

/////////////////////////////////////////////////////
//// Phong shading, ported from a4
//// Differences from a4:
////   - lights come from the framework's light UBO (li.pos / li.amb / li.dif / li.spec)
////     instead of a4's hand-made Light struct (position / Ia / Id / Is)
////   - lambertian uses its p, s, n arguments (the a4 version read vtx_position and
////     vtx_normal directly, which ignored the arguments)
////   - no texture: the building has no UVs, so the material's kd is the color
/////////////////////////////////////////////////////

//// li: light, e: eye position, p: surface position, s: light position, n: unit normal

vec3 shading_ambient(light li)
{
    return ka * li.amb.rgb;
}

vec3 shading_lambertian(light li, vec3 p, vec3 s, vec3 n)
{
    vec3 l = normalize(s - p);
    return kd * li.dif.rgb * max(0.0, dot(l, n));
}

vec3 shading_specular(light li, vec3 e, vec3 p, vec3 s, vec3 n)
{
    vec3 v = normalize(e - p);
    // Need negative l as input for reflect
    vec3 r = reflect(-normalize(s - p), n);
    return ks * li.spec.rgb * pow(max(0.0, dot(v, r)), shininess);
}

vec3 shading_phong(light li, vec3 e, vec3 p, vec3 s, vec3 n)
{
    return shading_ambient(li)
         + shading_lambertian(li, p, s, n)
         + shading_specular(li, e, p, s, n);
}

void main()
{
    vec3 e = position.xyz;              //// eye position
    vec3 p = vtx_position;              //// surface position
    vec3 N = normalize(vtx_normal);     //// normal vector

    //// Add up the Phong contribution of every light added with Add_Light() in main.cpp
    //// (a4's Step 5 "multiple lights", but with the scene's real lights)
    vec3 color = vec3(0.0);
    for (int i = 0; i < lt_att[0]; i++) {
        vec3 s = lt[i].pos.xyz;         //// light position
        color += shading_phong(lt[i], e, p, s, N);
    }

    //// Sky light 
    const vec3 SKY_LIGHT    = vec3(0.45, 0.55, 0.70);
    const vec3 GROUND_LIGHT = vec3(0.20, 0.28, 0.12);
    vec3 sky_light = mix(GROUND_LIGHT, SKY_LIGHT, N.y * 0.5 + 0.5);
    color += kd * sky_light;

    frag_color = vec4(color, 1.0);
}