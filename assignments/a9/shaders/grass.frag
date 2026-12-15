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
in vec3 terrain_normal; // terrain normal for lighting

uniform sampler2D tex_color;   /* texture sampler for color */

/*output variables*/
out vec4 frag_color;

void main()
{
    // keep uv half a texel inside the edges so GL_REPEAT + linear filtering
    // doesn't blend in the opposite edge (causes a dark line along the top)
    vec2 half_texel = 0.5 / vec2(textureSize(tex_color, 0));
    vec2 uv = clamp(vtx_uv, half_texel, 1.0 - half_texel);
    vec4 tex_color = texture(tex_color, uv);

    // alpha cutout
    if(tex_color.a < 0.5)
    {
        discard;
    }

    // Light the blade like the ground it grows from: use the terrain's normal at the
    // blade's base (a flat billboard's own normal would just follow the camera).
    // Same ka / kd as the terrain's Set_Ka / Set_Kd in main.cpp, so blades and ground match.
    const vec3 ka = vec3(0.1);
    const vec3 kd = vec3(0.9);

    vec3 n = normalize(terrain_normal);
    vec3 l = normalize(lt[0].pos.xyz - vtx_position);

    vec3 ambient = ka * lt[0].amb.rgb;
    vec3 diffuse = kd * lt[0].dif.rgb * max(dot(n, l), 0.0);

    frag_color = vec4(tex_color.rgb * (ambient + diffuse), 1.0) + vec4(0.18, 0.1, 0., 0.); // Lightening term here
}