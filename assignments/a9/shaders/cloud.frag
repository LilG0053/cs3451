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

    /* This if statement discard a fragment if its alpha value is below a threshold (for alpha blending) */

    if(tex_color.a < 0.1)
    {
        discard;
    }

    const float OPACITY = 0.9; // the whole cloud is a bit see-through
    const float BRIGHTNESS = 1.2; // to kind of soften the darkness of the greys of the cloud image
    const float DARK_OPACITY = 0.2; // opacity of the darkest grey parts; the white parts use OPACITY


    // here, the first two values of smoothstep represent this:
    // First value: anything below this brightness gets DARK_OPACITY, and
    // Second value: Anything above gets OPACITY
    // Middle gets merged between the two, so mid tier colors get more opaque
    
    float brightness = smoothstep(0.6, 0.95, dot(tex_color.rgb, vec3(0.2126, 0.7152, 0.0722)));
    float opacity = mix(DARK_OPACITY, OPACITY, brightness);
    frag_color = vec4(min(tex_color.rgb * BRIGHTNESS, 1.0), tex_color.a * opacity);
}